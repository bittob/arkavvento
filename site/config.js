// The Pages export fills this in without changing the development copy.
const productionApi = "https://arkavvento-api.arkavvento.workers.dev";
export const isLocalDev = location.hostname === '127.0.0.1';
export const apiBase = isLocalDev ? 'http://127.0.0.1:8787' : productionApi;
