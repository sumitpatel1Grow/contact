import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import adminThemeRouter from './routes/admin/theme/theme.route.js';
import adminVersionRouter from './routes/admin/version/version.route.js';
import adminLanguageRouter from './routes/admin/language/language.route.js';
import themeRouter from './routes/theme/theme.route.js';
import errorHandler from './middlewares/errorHandler.js';
import connectDB from './config/db.js';
import tokenRouter from './routes/accessToken/token.js';

dotenv.config();
connectDB();

const app = express();
const port = process.env.PORT || 3000;
const corsOptions = { origin: '*' };
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, '..', 'public');

app.use(express.json());
app.use(cors(corsOptions));
app.use(
  express.static(publicDir, {
    dotfiles: 'allow'
  })
);

app.get("/", (req, res) => {
  res.send("API is Working");
});

app.use('/admin', adminThemeRouter);
app.use('/v1/admin/version', adminVersionRouter);
app.use('/v1/admin/language', adminLanguageRouter);
app.use('/v1/token', tokenRouter)
app.use('/v1/theme', themeRouter)


app.get('/.well-known/apple-app-site-association', (req, res) => {
  try {
    const jsonData = require('./public/deeplinks.json')
    return res.json(jsonData)
  } catch (error) {
    return res.json({ message: 'file not found' })
  }
})

app.get('/Activity', (req, res) => {
  try {
    res.redirect('https://play.google.com/store/apps/details?id=com.phone.contacts.call.dialer')
  } catch (error) {
    return res.json({ message: 'page not found' })
  }
})

app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

app.use(errorHandler);

app.listen(port, () => {
  console.log(`✅ Server listening at ${port}`);
});