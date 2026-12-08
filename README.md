# Backend интернет-магазина

```bash
npm ci
npm start
npm test
```

Сервер слушает `http://127.0.0.1:3000`. Переменная `PORT` задаёт другой порт. Минимальная версия Node.js — 20.

У каждой коллекции есть `GET` и `POST` на её основном пути, а также `GET`, `PUT`, `PATCH` и `DELETE` на пути с `/:id`. Идентификатор назначается сервером. `POST` возвращает `201`, успешный `DELETE` — `204`.

| Коллекция | Поля JSON |
| --- | --- |
| `/products` | `name`, `price` |
| `/users` | `name`, `email` |
| `/orders` | `userId`, `items`, `status` |
