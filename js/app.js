console.log("app.js підключено")

// const listContainer = document.querySelector("#wishlist")
// listContainer.querySelectorAll(".wish-card").forEach(card => card.remove())
const API_URL = "/api/wishes"
const API_TIMEOUT_MS = 5000
const form = document.querySelector("#add-wish-form")
const wishFormSubmit = document.querySelector("#wish-form-submit")

const STORAGE_KEY = "wishlistItems"

function saveToLocalStorage(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
}

function loadFromLocalStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      return JSON.parse(raw)
    } else {
      return []
    }
  } catch (error) {
    console.error("Пошкоджені дані в localStorage:", error)
    return []
  }
}

const DB_NAME = "WishlistDB"
const DB_VERSION = 1
const STORE_NAME = "wishes"

// відкриває базу даних WishlistDB та створює сховище wishes при першому запуску
function openDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("IndexedDB не підтримується цим браузером."))
      return
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = (event) => {
      const db = event.target.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// додає новий запис або оновлює існуючий за ключем id
async function addItem(item) {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite")
    tx.objectStore(STORE_NAME).put({ ...item })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

// оновлює існуючий запис бажання в IndexedDB
async function updateItem(item) {
  return addItem(item)
}

// отримує масив усіх збережених бажань зі сховища wishes
async function getAllItems() {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly")
    const request = tx.objectStore(STORE_NAME).getAll()
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// видаляє запис бажання з IndexedDB за його id
async function deleteItem(id) {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite")
    tx.objectStore(STORE_NAME).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

const MIGRATED_KEY = "wishlistMigrated"

// одноразово переносить дані з localStorage у порожню IndexedDB і ставить прапорець міграції
async function migrateFromLocalStorage() {
  if (localStorage.getItem(MIGRATED_KEY) === "true") {
    return
  }

  const dbItems = await getAllItems()
  const localItems = loadFromLocalStorage()

  if (dbItems.length === 0 && localItems.length > 0) {
    for (const item of localItems) {
      await addItem(item)
    }
  }

  localStorage.setItem(MIGRATED_KEY, "true")
}

// перевіряє, що URL має безпечну схему http: або https: 
function sanitizeUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return ""
  const trimmed = rawUrl.trim()
  if (!trimmed) return ""

  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href
    }
    return ""
  } catch {
    return ""
  }
}

const { createApp } = Vue

const WishItem = {
  props: ['id', 'name', 'price', 'priority', 'url', 'isBought'],
  emits: ['toggle', 'delete', 'change-priority'],
  data() {
    return {
      isMenuOpen: false
    }
  },
  template: `
    <article
      class="wish-card"
      :class="[{ 'wish-card--bought': isBought }, priority ? 'wish-card--' + priority : '']"
      :data-priority="priority || ''">
      <img class="wish-card__img" src="https://ngp-ua.info/wp-content/uploads/2021/04/11-26.jpg" :alt="'Фото ' + name">
      <div class="wish-card__content">
        <h3 class="wish-card__name">
          <a :href="'#/wishes/' + id" data-link class="wish-card__link">{{ name }}</a>
        </h3>
        <p class="wish-card__price">{{ price }}</p>
      </div>
      <div class="wish-card__action">
        <button
          type="button"
          class="wish-card__action-btn"
          aria-label="Управління карткою"
          @click="isMenuOpen = !isMenuOpen">
          <svg class="wish-card__action-svg" xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 256 256"><path d="M227.31,73.37,182.63,28.68a16,16,0,0,0-22.63,0L36.69,152A15.86,15.86,0,0,0,32,163.31V208a16,16,0,0,0,16,16H92.69A15.86,15.86,0,0,0,104,219.31L227.31,96a16,16,0,0,0,0-22.63ZM92.69,208H48V163.31l88-88L180.69,120ZM192,108.68,147.31,64l24-24L216,84.68Z"></path></svg>
        </button>
        <div class="wish-card__dropdown" :class="{ hidden: !isMenuOpen }">
          <div class="wish-card__dropdown-item">
            <label>Пріоритет:
              <select
                class="wish-card__priority-select"
                :value="priority || ''"
                @change="$emit('change-priority', id, $event.target.value)">
                <option value="" disabled>Без пріоритету</option>
                <option value="high">Високий</option>
                <option value="medium">Середній</option>
                <option value="low">Низький</option>
              </select>
            </label>
          </div>
          <div class="wish-card__dropdown-item">
            <label>Придбано:
              <input
                type="checkbox"
                :checked="isBought"
                @change="$emit('toggle', id)">
            </label>
          </div>
          <div class="wish-card__dropdown-item">
            <button type="button" @click="$emit('delete', id)">Видалити</button>
          </div>
        </div>
      </div>
    </article>`
}

const vueApp = createApp({
  components: { WishItem },
  data() {
    return {
      wishes: [],
      isLoading: false,
      errorMessage: null,
      showReloadBtn: false,
      currentView: "home",
      selectedWish: null
    }
  },

  computed: {
    displayedWishes() {
      if (this.currentView === "purchased") {
        return this.wishes.filter(wish => wish.isBought)
      }
      return this.wishes
    },
    pageTitle() {
      if (this.currentView === "purchased") {
        return "Придбані бажання"
      }
      return "Мої бажання"
    },
    safeSelectedWishUrl() {
      return this.selectedWish ? sanitizeUrl(this.selectedWish.url) : ""
    }
  },

  methods: {
    async toggleItem(id) {
      const wish = this.wishes.find(i => i.id === id)
      if (wish) {
        wish.isBought = !wish.isBought
        await updateItem(wish)
        this.wishes = await getAllItems()
      }
    },

    async changePriority(id, newPriority) {
      const wish = this.wishes.find(i => i.id === id)
      if (wish) {
        wish.priority = newPriority
        await updateItem(wish)
        this.wishes = await getAllItems()
      }
    },

    async removeItem(id) {
      await deleteItem(id)
      this.wishes = await getAllItems()
      updateTotalCost()
    },

    // завантаження даних із локального API з обмеженням часу очікування через AbortController
    async loadWishes() {
      this.isLoading = true
      this.errorMessage = null
      this.showReloadBtn = false
      wishFormSubmit.disabled = true

      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS)

      try {
        const response = await fetch(API_URL, { signal: controller.signal })
        if (!response.ok) {
          const serverError = new Error(`Помилка сервера: код відповіді ${response.status}.`)
          serverError.isServerError = true
          throw serverError
        }

        const data = await response.json()
        const adaptedWishes = data.map(item => {
          return {
            id: item.id,
            name: item.name,
            price: Number(item.price),
            priority: item.priority ?? null,
            url: sanitizeUrl(item.url),
            isBought: Boolean(item.isBought)
          }
        })

        for (const wish of adaptedWishes) {
          await addItem(wish)
        }
        this.wishes = await getAllItems()
        updateTotalCost()

      } catch (error) {
        let messageText
        if (error.name === "AbortError") {
          messageText = "Перевищено час очікування відповіді від сервера. Спробуйте пізніше."
        } else if (error.isServerError) {
          messageText = error.message
        } else {
          messageText = "Відсутнє з'єднання з мережею або сервером. Перевірте підключення."
        }

        this.errorMessage = messageText
        this.showReloadBtn = true
        console.error(error)
      } finally {
        clearTimeout(timeoutId)
        this.isLoading = false
        wishFormSubmit.disabled = false
        console.log("Обробка завантаження API завершена.")
      }
    }
  }
})

const vm = vueApp.mount('#app')

// обробник відправки форми: зупиняє перезавантаження сторінки,
// збирає валідні дані з усіх полів у новий об'єкт та зберігає в IndexedDB
form.addEventListener("submit", async event => {
  event.preventDefault()

  const formWish = {
    id: Date.now(),
    isBought: false,
    priority: null
  }

  for (const element of form.elements) {
    if (!element.name) {
      continue
    }

    if (element.name === "price") {
      formWish[element.name] = Number(element.value)
      continue
    }

    if (element.type === "radio" && !element.checked) {
      continue
    }

    formWish[element.name] = element.value
  }

  formWish.url = sanitizeUrl(formWish.url)
  await addItem(formWish)
  vm.wishes = await getAllItems()
  updateTotalCost()
  form.reset()
})

const formPriceInput = document.querySelector("#wish-price")
// валідація ціни "на льоту": перевіряє значення під час введення
// і блокує відправку форми через setCustomValidity, якщо ціна <= 0
formPriceInput.addEventListener("input", () => {
  if (Number(formPriceInput.value) <= 0 && formPriceInput.value !== "") {
    formPriceInput.setCustomValidity("Ціна повинна бути більшою за 0.")
  } else {
    formPriceInput.setCustomValidity("")
  }
})

const formUrlInput = document.querySelector("#wish-url")
// блокує небезпечні схеми URL, дозволяючи лише http:// або https://
formUrlInput.addEventListener("input", () => {
  const value = formUrlInput.value.trim()
  if (value !== "" && !sanitizeUrl(value)) {
    formUrlInput.setCustomValidity("Посилання має починатися з http:// або https://.")
  } else {
    formUrlInput.setCustomValidity("")
  }
})

function calcTotalCost(wishesArr) {
  let totalCost = 0
  wishesArr.forEach(wish => {
    totalCost += wish.price
  })
  return totalCost
}

function updateTotalCost() {
  const totalCostEl = document.querySelector(".total-amount__num")
  if (totalCostEl) {
    totalCostEl.textContent = calcTotalCost(vm.wishes)
  }
  updateSavingsProgress()
}

const SAVINGS_KEY = "wishlistSavings"
const savingsInput = document.querySelector("#savings-input")
const savingsFill = document.querySelector("#savings-fill")
const savingsPercent = document.querySelector("#savings-percent")

// відновлюємо раніше введену накопичену суму при завантаженні сторінки
if (savingsInput) {
  savingsInput.value = localStorage.getItem(SAVINGS_KEY) || ""
}

// розраховує відсоток накопиченої суми від загальної вартості бажань і оновлює прогрес-бар
function updateSavingsProgress() {
  if (!savingsInput || !savingsFill || !savingsPercent) return

  const totalCost = calcTotalCost(vm.wishes)
  const savedAmount = Math.max(0, Number(savingsInput.value) || 0)

  let percent = 0
  if (totalCost > 0) {
    percent = Math.min(100, Math.round((savedAmount / totalCost) * 100))
  }

  savingsFill.style.width = `${percent}%`
  savingsPercent.textContent = `${percent}%`
}

// оновлює прогрес-бар і зберігає введену суму в localStorage при кожній зміні поля
if (savingsInput) {
  savingsInput.addEventListener("input", () => {
    localStorage.setItem(SAVINGS_KEY, savingsInput.value)
    updateSavingsProgress()
  })
}

let initPromise = null

// гарантує одноразову міграцію та завантаження бажань із IndexedDB перед рендером маршруту
async function ensureWishesLoaded() {
  if (!initPromise) {
    initPromise = (async () => {
      try {
        await migrateFromLocalStorage()
        const dbWishes = await getAllItems()
        if (dbWishes.length > 0) {
          vm.wishes = dbWishes
          updateTotalCost()
        } else {
          await vm.loadWishes()
        }
      } catch (error) {
        console.error("Помилка відкриття IndexedDB:", error)
        vm.errorMessage = "Не вдалося відкрити локальну базу даних IndexedDB. Можливо, увімкнено приватний режим або сховище заблоковано браузером."
        vm.showReloadBtn = false
      }
    })()
  }
  return initPromise
}

// view для маршруту "/" — показує повний список бажань із IndexedDB
async function renderHome() {
  await ensureWishesLoaded()
  if (vm.errorMessage) return
  vm.wishes = await getAllItems()
  vm.selectedWish = null
  vm.currentView = "home"
  updateTotalCost()
}

// view для маршруту "/purchased" — показує лише придбані бажання 
async function renderPurchased() {
  await ensureWishesLoaded()
  if (vm.errorMessage) return
  vm.wishes = await getAllItems()
  vm.selectedWish = null
  vm.currentView = "purchased"
  updateTotalCost()
}

// view для маршруту "/wishes/:id" — знаходить один запис за id
async function renderWishDetail(params) {
  await ensureWishesLoaded()
  if (vm.errorMessage) return
  const items = await getAllItems()
  vm.wishes = items
  vm.selectedWish = items.find(wish => String(wish.id) === String(params.id)) || null
  vm.currentView = "detail"
  updateTotalCost()
}

// таблиця маршрутів SPA: зіставляє URL-патерн із відповідною view-функцією
const routes = [
  { path: "/", view: renderHome },
  { path: "/wishes/:id", view: renderWishDetail },
  { path: "/purchased", view: renderPurchased }
]

// порівнює поточний шлях із патернами маршрутів і витягує динамічні параметри 
function matchRoute(path) {
  const pathParts = path.split("/").filter(Boolean)

  for (const route of routes) {
    const routeParts = route.path.split("/").filter(Boolean)
    if (routeParts.length !== pathParts.length) continue

    const params = {}
    const isMatch = routeParts.every((part, i) => {
      if (part.startsWith(":")) {
        params[part.slice(1)] = pathParts[i]
        return true
      }
      return part === pathParts[i]
    })

    if (isMatch) {
      return { view: route.view, params }
    }
  }

  return null // маршрут не знайдено — сторінка 404
}

// програмно змінює хеш URL без перезавантаження сторінки
function navigate(path) {
  const targetHash = path.startsWith("#") ? path : `#${path}`
  if (location.hash === targetHash) {
    renderRoute()
  } else {
    location.hash = targetHash
  }
}

// перехоплює кліки по внутрішніх посиланнях із data-link замість стандартного переходу
document.addEventListener("click", (event) => {
  const link = event.target.closest("a[data-link]")
  if (!link) return

  event.preventDefault()
  navigate(link.getAttribute("href"))
})

// підсвічує активний пункт навігації відповідно до поточного маршруту
function updateActiveNavLink(currentPath) {
  document.querySelectorAll("a[data-link].main-nav__link").forEach((link) => {
    const linkPath = (link.getAttribute("href") || "").replace(/^#/, "") || "/"
    link.classList.toggle("main-nav__link--active", linkPath === currentPath)
  })
}

const addWishSection = document.querySelector(".add-new-wish")
const totalAside = document.querySelector(".total-amount")
const mainAsideWrapper = document.querySelector(".main-aside-wrapper")

// визначає поточний маршрут за location.hash і викликає відповідну view-функцію
function renderRoute() {
  const path = location.hash.slice(1) || "/"
  updateActiveNavLink(path)

  const isHome = path === "/"

  if (addWishSection) {
    addWishSection.classList.toggle("hidden", !isHome)
  }
  if (totalAside) {
    totalAside.classList.toggle("hidden", !isHome)
  }
  if (mainAsideWrapper) {
    mainAsideWrapper.classList.toggle("main-aside-wrapper--full", !isHome)
  }

  const matched = matchRoute(path)
  if (matched) {
    matched.view(matched.params)
  } else {
    vm.selectedWish = null
    vm.currentView = "not-found"
  }
}

window.addEventListener("hashchange", renderRoute)
window.addEventListener("DOMContentLoaded", renderRoute)