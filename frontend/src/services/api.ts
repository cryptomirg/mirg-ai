import axios from 'axios';
import { VideoConfig } from '../types';

const API_BASE_URL = '/api';

export const generateVideo = async (config: VideoConfig) => {
  const response = await axios.post(`${API_BASE_URL}/video/generate`, config);
  return response.data;
};

export const getVideoStatus = async (jobId: string) => {
  const response = await axios.get(`${API_BASE_URL}/video/status/${jobId}`);
  return response.data;
};

export const approveScript = async (jobId: string, script: string) => {
  const response = await axios.post(`${API_BASE_URL}/video/approve-script/${jobId}`, {
    script,
    proceed: true
  });
  return response.data;
};

export const downloadVideo = async (jobId: string) => {
  window.location.href = `${API_BASE_URL}/video/download/${jobId}`;
};

