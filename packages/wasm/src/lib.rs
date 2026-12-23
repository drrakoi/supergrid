//! A column store for tables whose values change all the time. JavaScript
//! writes values straight into memory and asks for the order of the rows.
//! WebAssembly runs on one thread and each table has its own instance, so all
//! state lives in one static.

use std::cmp::Ordering;
use std::ptr::addr_of_mut;

/// Missing values are NaN. Text is stored as an index into a table of ranks.
type Column = Vec<f64>;

#[derive(Clone, PartialEq)]
enum Rule {
    /// Inclusive limits, unless the flag for that side is set.
    Range {
        column: usize,
        low: f64,
        high: f64,
        above: bool,
        below: bool,
    },
    /// One flag per distinct text of the column.
    Mask { column: usize, mask: usize },
}

#[derive(Clone, Copy, PartialEq)]
struct Key {
    column: usize,
    descending: bool,
    /// The values are texts, so compare their ranks.
    ranked: bool,
}

#[derive(Clone, Default, PartialEq)]
struct Query {
    rules: Vec<Rule>,
    any: bool,
    /// A row matches the search if one of these does.
    search: Vec<Rule>,
    keys: Vec<Key>,
}

#[derive(Default)]
struct Store {
    rows: usize,
    columns: Vec<Column>,
    ranks: Vec<Vec<f64>>,
    masks: Vec<Vec<u8>>,
    /// Rows written since the last arrangement.
    dirty: Vec<u8>,
    next: Query,
    last: Option<Query>,
    /// The first sort key of each row, as bits that sort like the values.
    keys: Vec<u64>,
    order: Vec<u32>,
}

static mut STORE: Option<Store> = None;

fn store() -> &'static mut Store {
    // Sound because WebAssembly calls never overlap on one thread.
    unsafe { (*addr_of_mut!(STORE)).get_or_insert_with(Store::default) }
}

/// Map a number to bits with the same order. Missing values are always last.
fn bits(value: f64, descending: bool) -> u64 {
    if value.is_nan() {
        return u64::MAX;
    }
    // Adding zero turns -0 into 0, which are equal in JavaScript.
    let raw = (value + 0.).to_bits();
    let sorted = if raw >> 63 == 1 { !raw } else { raw | 1 << 63 };
    if descending {
        !sorted
    } else {
        sorted
    }
}

impl Store {
    fn key(&self, key: Key, row: usize) -> u64 {
        let value = self.columns[key.column][row];
        let value = if key.ranked && !value.is_nan() {
            self.ranks[key.column][value as usize]
        } else {
            value
        };
        bits(value, key.descending)
    }

    fn passes(&self, rule: &Rule, row: usize) -> bool {
        match *rule {
            Rule::Range {
                column,
                low,
                high,
                above,
                below,
            } => {
                let value = self.columns[column][row];
                (if above { value > low } else { value >= low })
                    && (if below { value < high } else { value <= high })
            }
            Rule::Mask { column, mask } => {
                let value = self.columns[column][row];
                let mask = &self.masks[mask];
                // The flag after the last text is for missing values.
                let at = if value.is_nan() {
                    mask.len() - 1
                } else {
                    value as usize
                };
                mask[at] == 1
            }
        }
    }

    fn matches(&self, query: &Query, row: usize) -> bool {
        let mut rules = query.rules.iter();
        let filtered = query.rules.is_empty()
            || if query.any {
                rules.any(|rule| self.passes(rule, row))
            } else {
                rules.all(|rule| self.passes(rule, row))
            };
        filtered
            && (query.search.is_empty() || query.search.iter().any(|rule| self.passes(rule, row)))
    }

    /// Ties keep the order of the data, as in a stable sort.
    fn compare(&self, rest: &[Key], a: u32, b: u32) -> Ordering {
        let (x, y) = (a as usize, b as usize);
        self.keys[x]
            .cmp(&self.keys[y])
            .then_with(|| {
                rest.iter()
                    .map(|&key| self.key(key, x).cmp(&self.key(key, y)))
                    .find(|order| order.is_ne())
                    .unwrap_or(Ordering::Equal)
            })
            .then(a.cmp(&b))
    }

    fn arrange(&mut self) {
        let query = std::mem::take(&mut self.next);
        let same = self.last.as_ref() == Some(&query);
        let written = self.dirty.iter().filter(|&&flag| flag == 1).count();
        let partial = same && written < self.rows / 2;
        if partial && written == 0 {
            self.next = Query::default();
            return;
        }

        let first = query.keys.first().copied();
        let mut keys = std::mem::take(&mut self.keys);
        keys.resize(self.rows, 0);
        let mut changed = Vec::with_capacity(if partial { written } else { self.rows });
        for row in 0..self.rows {
            if partial && self.dirty[row] == 0 {
                continue;
            }
            keys[row] = first.map_or(0, |key| self.key(key, row));
            if self.matches(&query, row) {
                changed.push(row as u32);
            }
        }
        self.keys = keys;

        let rest = query.keys.get(1..).unwrap_or_default();
        if first.is_some() {
            changed.sort_unstable_by(|&a, &b| self.compare(rest, a, b));
        }
        self.order = if partial {
            self.merge(rest, &changed)
        } else {
            changed
        };
        self.dirty.fill(0);
        self.last = Some(query);
    }

    /// Rows that did not change are still in order, so only place the others.
    fn merge(&self, rest: &[Key], changed: &[u32]) -> Vec<u32> {
        let mut result = Vec::with_capacity(self.order.len() + changed.len());
        let mut next = 0;
        for &row in &self.order {
            if self.dirty[row as usize] == 1 {
                continue;
            }
            while next < changed.len() && self.compare(rest, changed[next], row).is_lt() {
                result.push(changed[next]);
                next += 1;
            }
            result.push(row);
        }
        result.extend_from_slice(&changed[next..]);
        result
    }
}

/// Start over with this many rows and no columns.
#[no_mangle]
pub extern "C" fn reset(rows: usize) {
    *store() = Store {
        rows,
        dirty: vec![0; rows],
        ..Store::default()
    };
}

#[no_mangle]
pub extern "C" fn add_column() -> usize {
    let store = store();
    store.columns.push(vec![f64::NAN; store.rows]);
    store.ranks.push(Vec::new());
    store.columns.len() - 1
}

#[no_mangle]
pub extern "C" fn values(column: usize) -> *mut f64 {
    store().columns[column].as_mut_ptr()
}

#[no_mangle]
pub extern "C" fn dirty() -> *mut u8 {
    store().dirty.as_mut_ptr()
}

/// Space for the rank of each distinct text. Forgets the last order.
#[no_mangle]
pub extern "C" fn ranks(column: usize, len: usize) -> *mut f64 {
    let store = store();
    store.last = None;
    store.ranks[column].resize(len, 0.);
    store.ranks[column].as_mut_ptr()
}

/// Space for the flags of a mask. Forgets the last order.
#[no_mangle]
pub extern "C" fn mask(index: usize, len: usize) -> *mut u8 {
    let store = store();
    store.last = None;
    if store.masks.len() <= index {
        store.masks.resize(index + 1, Vec::new());
    }
    store.masks[index].resize(len, 0);
    store.masks[index].as_mut_ptr()
}

#[no_mangle]
pub extern "C" fn add_range(column: usize, low: f64, high: f64, above: bool, below: bool) {
    store().next.rules.push(Rule::Range {
        column,
        low,
        high,
        above,
        below,
    });
}

#[no_mangle]
pub extern "C" fn add_mask(column: usize, mask: usize, search: bool) {
    let next = &mut store().next;
    let rules = if search {
        &mut next.search
    } else {
        &mut next.rules
    };
    rules.push(Rule::Mask { column, mask });
}

#[no_mangle]
pub extern "C" fn add_key(column: usize, descending: bool, ranked: bool) {
    store().next.keys.push(Key {
        column,
        descending,
        ranked,
    });
}

/// Filter and sort. Returns the number of rows, which `order` points to.
#[no_mangle]
pub extern "C" fn arrange(any: bool) -> usize {
    let store = store();
    store.next.any = any;
    store.arrange();
    store.order.len()
}

#[no_mangle]
pub extern "C" fn order() -> *const u32 {
    store().order.as_ptr()
}

/// Add up a column over every row, or only over the arranged ones.
#[no_mangle]
pub extern "C" fn sum(column: usize, arranged: bool) -> f64 {
    let store = store();
    let values = &store.columns[column];
    let add = |total: f64, value: f64| if value.is_nan() { total } else { total + value };
    if arranged {
        store
            .order
            .iter()
            .fold(0., |total, &row| add(total, values[row as usize]))
    } else {
        values.iter().fold(0., |total, &value| add(total, value))
    }
}

/// Order of plain numbers. A single call, for tables that do not change.
#[no_mangle]
pub extern "C" fn sort() -> usize {
    let store = store();
    store.next = Query {
        keys: vec![Key {
            column: 0,
            descending: false,
            ranked: false,
        }],
        ..Query::default()
    };
    store.arrange();
    store.order.len()
}
