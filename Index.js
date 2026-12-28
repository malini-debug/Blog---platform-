import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const { Schema, model } = mongoose;
const author = { type: Schema.Types.ObjectId, ref: 'User', required: true };

const User = model('User', new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true }
}));
const Post = model('Post', new Schema({
  title: { type: String, required: true, trim: true },
  body: { type: String, required: true },
  author,
  comments: [new Schema({ text: { type: String, required: true, trim: true }, author }, { timestamps: true })]
}, { timestamps: true }));

const app = express();
app.use(cors(), express.json());

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const session = user => ({
  token: jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' }),
  user: { id: user.id, name: user.name }
});
const auth = (req, res, next) => {
  try {
    req.userId = jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET).id;
    next();
  } catch {
    res.status(401).json({ message: 'Please log in again' });
  }
};
const findPost = async id => (await Post.findById(id)) || fail(404, 'Post not found');
const full = post => post.populate(['author', 'comments.author'].map(path => ({ path, select: 'name' })));
const own = (doc, req) => doc.author.equals(req.userId) || fail(403, 'You can only change your own content');

app.post('/api/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || typeof password !== 'string' || password.length < 6)
    fail(400, 'Enter name, email and a password of 6+ characters');
  const user = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
  res.status(201).json(session(user));
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: String(email).toLowerCase().trim() });
  if (!user || !(await bcrypt.compare(String(password), user.password))) fail(401, 'Wrong email or password');
  res.json(session(user));
});

app.get('/api/posts', async (req, res) => {
  res.json(await Post.find().sort('-createdAt').populate('author', 'name'));
});
app.get('/api/posts/:id', async (req, res) => {
  res.json(await full(await findPost(req.params.id)));
});
app.post('/api/posts', auth, async (req, res) => {
  const { title, body } = req.body;
  res.status(201).json(await Post.create({ title, body, author: req.userId }));
});
app.put('/api/posts/:id', auth, async (req, res) => {
  const post = await findPost(req.params.id);
  own(post, req);
  post.set({ title: req.body.title, body: req.body.body });
  res.json(await post.save());
});
app.delete('/api/posts/:id', auth, async (req, res) => {
  const post = await findPost(req.params.id);
  own(post, req);
  await post.deleteOne();
  res.json({ message: 'Deleted' });
});
app.post('/api/posts/:id/comments', auth, async (req, res) => {
  const post = await findPost(req.params.id);
  post.comments.push({ text: req.body.text, author: req.userId });
  await post.save();
  res.status(201).json(await full(post));
});
app.delete('/api/posts/:id/comments/:cid', auth, async (req, res) => {
  const post = await findPost(req.params.id);
  const comment = post.comments.id(req.params.cid) || fail(404, 'Comment not found');
  own(comment, req);
  comment.deleteOne();
  await post.save();
  res.json(await full(post));
});

app.use((err, req, res, next) => {
  if (err.code === 11000) return res.status(400).json({ message: 'Email already registered' });
  const status = err.status || (['ValidationError', 'CastError'].includes(err.name) ? 400 : 500);
  res.status(status).json({ message: status === 500 ? 'Server error' : err.message });
});

await mongoose.connect(process.env.MONGO_URI);
const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API running on port ${port}`));
