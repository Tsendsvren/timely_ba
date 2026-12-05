/** Action-ийн үр дүн Promise (API) эсвэл шууд утга (тестийн орлуулагч) байж болно. */
export const settle = (result, then) => (typeof result?.then === 'function' ? result.then(then) : then(result));
