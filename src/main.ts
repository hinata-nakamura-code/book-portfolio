import '@fontsource/zen-kurenaido/400.css';
import '@fontsource/zen-old-mincho/400.css';
import '@fontsource/zen-old-mincho/700.css';
import '@fontsource/zen-old-mincho/900.css';
import './styles/base.css';
import './styles/book.css';
import './styles/pages.css';
import { Book } from './book';

const app = document.getElementById('app');
if (app) new Book(app);
