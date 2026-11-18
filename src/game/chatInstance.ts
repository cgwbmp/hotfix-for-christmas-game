import { createChat } from './chat';
import { gameStore } from './gameStore';

/** The app's chat scheduler; started in main.tsx after `booted`. */
export const chat = createChat(gameStore);
