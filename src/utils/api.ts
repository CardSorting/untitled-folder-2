import { ApiService } from '../services/ApiService';

const apiService = ApiService.getInstance();

export const sendMessage = (message: string): Promise<string> => {
  return apiService.sendMessage(message);
};
