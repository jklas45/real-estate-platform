// Isolated so tests can replace it (Jest cannot parse import.meta).
export const API_BASE: string = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000/api';
