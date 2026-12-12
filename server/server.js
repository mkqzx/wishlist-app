const express = require("express")
const wishes = require("./wishes.json")
const app = express()

// ендпоінт списку — повертає всі бажання як JSON 
app.get("/api/wishes", (req, res) => {
  res.json(wishes)
})

// ендпоінт деталей — повертає один запис за id або 404 з JSON-помилкою
app.get("/api/wishes/:id", (req, res) => {
  const wish = wishes.find(item => String(item.id) === String(req.params.id))

  if (!wish) {
    return res.status(404).json({ error: "Бажання не знайдено" })
  }

  res.json(wish)
})

// заборона віддавати службові файли самої теки server/ як статику
app.use("/server", (req, res) => {
  res.status(404).json({ error: "Маршрут не знайдено" })
})

const path = require("path")
const PORT = 3000

// роздача статичних файлів фронтенду із кореня проєкту
app.use(express.static(path.join(__dirname, "..")))

// обробка будь-яких інших неіснуючих маршрутів 
app.use((req, res) => {
  res.status(404).json({ error: "Маршрут не знайдено" })
})

app.listen(PORT, () => {
  console.log(`Сервер запущено на http://localhost:${PORT}`)
})