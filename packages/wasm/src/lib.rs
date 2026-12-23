// Each sort owns a fresh instance. Its memory is released with the worker.
#[no_mangle]
pub extern "C" fn allocate(len: usize) -> *mut f64 {
    Vec::leak(vec![0.; len]).as_mut_ptr()
}
/// # Safety
/// Pass the pointer returned by allocate with the same length.
#[no_mangle]
pub unsafe extern "C" fn sort(ptr: *const f64, len: usize) -> *mut u32 {
    let values = std::slice::from_raw_parts(ptr, len);
    let mut indices: Vec<_> = (0..len as u32).collect();
    indices.sort_unstable_by(|&a, &b| {
        values[a as usize]
            .total_cmp(&values[b as usize])
            .then(a.cmp(&b))
    });
    indices.leak().as_mut_ptr()
}
