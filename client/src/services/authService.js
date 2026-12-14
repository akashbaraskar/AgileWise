import apiClient from './apiClient';

export async function registerUser(payload) {
  const { data } = await apiClient.post('/auth/register', payload);
  return data.data;
}

export async function loginUser(payload) {
  const { data } = await apiClient.post('/auth/login', payload);
  return data.data;
}

export async function logoutUser() {
  const { data } = await apiClient.post('/auth/logout');
  return data;
}

export async function fetchCurrentUser() {
  const { data } = await apiClient.get('/auth/me');
  return data.data.user;
}

export async function updateProfile(payload) {
  const { data } = await apiClient.patch('/auth/me', payload);
  return data.data.user;
}

export async function changePassword(payload) {
  const { data } = await apiClient.patch('/auth/change-password', payload);
  return data;
}
