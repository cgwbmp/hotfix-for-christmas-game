import { chat } from '../game/chatInstance';
import { gameStore } from '../game/gameStore';
import { createPreviews } from './previews';

export const previews = createPreviews(chat, gameStore);
