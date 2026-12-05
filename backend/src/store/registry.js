const resets = [];
export const registerStore = (reset) => { resets.push(reset); };
export const resetAll = () => resets.forEach((fn) => fn());
