import '@fontsource/alegreya/cyrillic-400.css'; import '@fontsource/alegreya/latin-400.css'; import '@fontsource/alegreya/cyrillic-700.css'; import '@fontsource/alegreya/latin-700.css';
import '@fontsource/alegreya-sc/cyrillic-800.css'; import '@fontsource/alegreya-sc/latin-800.css';
import '@fontsource/neucha/cyrillic-400.css'; import '@fontsource/neucha/latin-400.css';
import './ui/style.css';
import { Game } from './game';
import { festive } from './ui/xmas';

const game = new Game(document.getElementById('view') as HTMLCanvasElement);
festive(); void game.boot();
if (import.meta.env.DEV) (window as unknown as { jb: Game }).jb = game; // для автотестов и отладки
