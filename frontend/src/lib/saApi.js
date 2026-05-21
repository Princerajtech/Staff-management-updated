import axios from "axios";

const BASE = process.env.REACT_APP_BACKEND_URL;
export const SA_API = `${BASE}/api`;

const saApi = axios.create({ baseURL: SA_API, withCredentials: true });

saApi.interceptors.request.use((config) => {
  const t = localStorage.getItem("sa_token");
  if (t && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${t}`;
  }
  return config;
});

export default saApi;
