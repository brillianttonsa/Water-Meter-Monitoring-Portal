import axios from 'axios'
/** Axios client pointing at the configurable NestJS API prefix. */
export const api = axios.create({ 
    baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api',
    withCredentials: true,
})
