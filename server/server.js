const express = require("express")
const path = require("path")
const wishes = require("./wishes.json")

const app = express()
const PORT = 3000
const CLIENT_ROOT = path.join(__dirname, "..")

// заголовки безпеки для всіх відповідей сервера
app.use((req, res, next) => {
  // забороняє браузеру "вгадувати" MIME-тип файлу (захист від MIME-sniffing)
  res.setHeader("X-Content-Type-Options", "nosniff")

  // дозволяємо лише конкретні джерела, які використовує застосунок
  // 'unsafe-eval' потрібен для runtime-компілятора шаблонів Vue 3 
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' https://unpkg.com 'unsafe-eval'",
      "style-src 'self' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' https://ngp-ua.info",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'"
    ].join("; ")
  )

  next()
})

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

// обмежена роздача статики, доступні лише клієнтські теки та index.html
// файли кореня і тека server/ не віддаються
app.use("/css", express.static(path.join(CLIENT_ROOT, "css")))
app.use("/js", express.static(path.join(CLIENT_ROOT, "js")))
app.use("/assets", express.static(path.join(CLIENT_ROOT, "assets")))

app.get(["/", "/index.html"], (req, res) => {
  res.sendFile(path.join(CLIENT_ROOT, "index.html"))
})

// обробка будь-яких інших неіснуючих або заборонених маршрутів
app.use((req, res) => {
  res.status(404).json({ error: "Маршрут не знайдено" })
})

app.listen(PORT, () => {
  console.log(`Сервер запущено на http://localhost:${PORT}`)
})