# Blog Platform with Comments (MERN)

## Features
- Register, login, JWT authentication (bcrypt password hashing)
- Create, edit, delete your own posts
- Comments on posts; delete your own comments
- REST API with MongoDB

## Run
Needs Node.js 20.19+ and MongoDB (local or a MongoDB Atlas link).

Terminal 1:

    cd server
    npm install
    cp .env.example .env      # Windows: copy .env.example .env
    npm start

Set MONGO_URI and JWT_SECRET in .env before npm start.

Terminal 2:

    cd client
    npm install
    npm run dev

Open http://localhost:5173

## API
| Method | URL | Login needed |
|---|---|---|
| POST | /api/register, /api/login | No |
| GET | /api/posts, /api/posts/:id | No |
| POST | /api/posts | Yes |
| PUT, DELETE | /api/posts/:id | Author only |
| POST | /api/posts/:id/comments | Yes |
| DELETE | /api/posts/:id/comments/:cid | Comment author only |
