console.log("app.js підключено")

const listContainer = document.querySelector("#wishlist")
// listContainer.querySelectorAll(".wish-card").forEach(card => card.remove())
const API_URL = "https://jsonplaceholder.typicode.com/todos?userId=2"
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

const { createApp } = Vue;

const WishItem = {
  props: ['id', 'name', 'price', 'priority', 'url', 'isBought'],
  emits: ['toggle', 'delete'],
  template: `
    <article class="wish-card" :class="[{ 'wish-card--bought': isBought }, priority ? 'wish-card--' + priority : '']">
      <img class="wish-card__img" src="https://ngp-ua.info/wp-content/uploads/2021/04/11-26.jpg" :alt="'Фото ' + name">
      <div class="wish-card__content">
        <h3 class="wish-card__name">{{ name }}</h3>
        <p class="wish-card__url" v-if="url">{{ url }}</p>
        <p class="wish-card__price">{{ price }}</p>
      </div>
      <div class="wish-card__action">
        <button type="button" class="wish-card__action-btn" aria-label="Управління карткою">
          <svg class="wish-card__action-svg" xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 256 256"><path d="M227.31,73.37,182.63,28.68a16,16,0,0,0-22.63,0L36.69,152A15.86,15.86,0,0,0,32,163.31V208a16,16,0,0,0,16,16H92.69A15.86,15.86,0,0,0,104,219.31L227.31,96a16,16,0,0,0,0-22.63ZM92.69,208H48V163.31l88-88L180.69,120ZM192,108.68,147.31,64l24-24L216,84.68Z"></path></svg>
        </button>
        <div class="wish-card__dropdown hidden">
          <div class="wish-card__dropdown-item">
            <label>Пріоритет:
              <select class="wish-card__priority-select" :value="priority">
                <option value="high">Високий</option>
                <option value="medium">Середній</option>
                <option value="low">Низький</option>
              </select>
            </label>
          </div>
          <div class="wish-card__dropdown-item">
            <label>Придбано:
            <input type="checkbox"
            :checked="isBought"
            @change = "$emit('toggle', id)">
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
      wishes: []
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

    async removeItem(id) {
      await deleteItem(id)
      this.wishes = await getAllItems()
      updateTotalCost()
    },

    // функція для завантаження даних із зовнішнього API
    async loadWishes() {
      wishFormSubmit.disabled = true

      try {
        const response = await fetch(API_URL)
        if (!response.ok) {
          throw new Error(`Помилка сервера: ${response.status}`)
        }
        const data = await response.json()
        const adaptedWishes = data.map(item => {
          return {
            id: item.id,
            name: item.title,
            price: Math.floor(Math.random() * 5000) + 100,
            priority: null,
            url: `https://example.com/wish/${item.id}`,
            isBought: item.completed
          }
        })

        for (const wish of adaptedWishes) {
          await addItem(wish)
        }
        this.wishes = await getAllItems()
        updateTotalCost()

      } catch (error) {
        let messageText = "Помилка: мережевий збій - Список бажань недоступний офлайн."
        if (error.message.includes("Помилка сервера")) {
          messageText = error.message
        }
        listContainer.innerHTML = `
        <div class="error-message">
          <p>${messageText}</p>
          <button type="button" class="reload-btn">
            <p>Оновити список</p>
          </button>
        </div>`
        console.error(error)
      } finally {
        wishFormSubmit.disabled = false
        console.log("Обробка завантаження API завершена.")
      }
    }
  },

  async mounted() {
    try {
      await migrateFromLocalStorage()
      const dbWishes = await getAllItems()
      if (dbWishes.length > 0) {
        this.wishes = dbWishes
        updateTotalCost()
      } else {
        await this.loadWishes()
      }
    } catch (error) {
      console.error("Помилка відкриття IndexedDB:", error)
      listContainer.innerHTML = `
        <div class="error-message">
          <p>Не вдалося відкрити локальну базу даних IndexedDB.
          Можливо, увімкнено приватний режим або сховище заблоковано браузером.</p>
        </div>`
    }
  }
})

const vm = vueApp.mount('#wishlist')

// обробка події для кнопки повторного завантаження сторінки
listContainer.addEventListener("click", event => {
  const reloadBtn = event.target.closest(".reload-btn")
  if (reloadBtn) {
    vm.loadWishes()
  }
})

// обробник відправки форми: зупиняє перезавантаження сторінки, 
// збирає валідні дані з усіх полів у новий об'єкт та викликає рендер
form.addEventListener("submit", async event => {
  event.preventDefault()

  // const formWish = new FormData(form) або можна так
  const formWish = {
    id: Date.now(),
    isBought: false
  }

  for (const element of form.elements)
  {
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

  // wishes.push(formWish)
  // renderWishes(wishes)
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
  }
  else {
    formPriceInput.setCustomValidity("")
  }
})

// делегування події кліку: addEventListener на головному контейнері, який відловлює 
// натискання на кнопку управління будь-якої картки і відкриває/закриває її меню
listContainer.addEventListener("click", event => {
  const actionBtn = event.target.closest(".wish-card__action-btn")

  if (actionBtn) {
    const actionsContainer = actionBtn.closest(".wish-card__action")
    const dropdown = actionsContainer.querySelector(".wish-card__dropdown")
    dropdown.classList.toggle("hidden")
  }
})

// делегування події зміни: перехоплює зміну випадаючого списку пріоритетів,
// оновлює дата-атрибут і точково перефарбовує поточну картку без повного перерендеру
listContainer.addEventListener("change", event => {
  if (event.target.matches(".wish-card__priority-select")) {
    const cardItem = event.target.closest(".wish-card")
    const newPriority = event.target.value

    cardItem.dataset.priority = newPriority
    cardItem.classList.remove("wish-card--high", "wish-card--medium", "wish-card--low")

    if (newPriority === "high") {
      cardItem.classList.add("wish-card--high")
    }
    else if (newPriority === "medium") {
      cardItem.classList.add("wish-card--medium")
    }
    else if (newPriority == "low") {
      cardItem.classList.add("wish-card--low")
    }
  }
})

listContainer.addEventListener("click", event => {
  const dropdownBtn = event.target.closest(".wish-card__dropdown-btn")

  if (dropdownBtn) {
    const dataDropdownBtn = dropdownBtn.dataset.action
    
    if (dataDropdownBtn === "complete") {
      const wishCard = dropdownBtn.closest(".wish-card")
      wishCard.classList.toggle("wish-card--bought")
    }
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

  // оновлює прогрес-бар і зберігає введену суму в localStorage при кожній зміні поля
  if (savingsInput) {
    savingsInput.addEventListener("input", () => {
      localStorage.setItem(SAVINGS_KEY, savingsInput.value)
      updateSavingsProgress()
    })
  }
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


// function updateTotalCost() {
//   const totalCostEl = document.querySelector(".total-amount__num")
//   if (totalCostEl) {
//     totalCostEl.textContent = calcTotalCost(vm.wishes)
//   }
// }

// функція рендеру: перебирає масив даних, динамічно створює HTML-картки з відповідними 
// класами та атрибутами пріоритету, після чого додає їх у DOM-контейнер сторінки

// Функцію ручного рендеру DOM з закоментовано,
// оскільки її повністю замінено Vue-компонентом та директивою v-for

// const renderWishes = (wishesArr) => {
//   listContainer.innerHTML = ""

//   wishesArr.forEach(wish => {
//     const cardItem = document.createElement("article")
//     cardItem.className = "wish-card"

//     // const cardName = document.createElement("h3")
//     // cardName.className = "wish-card__name"
//     // cardName.textContent = wish.name

//     // const cardPrice = document.createElement("p")
//     // cardPrice.className = "wish-card__price"
//     // cardPrice.textContent = wish.price

//     // cardItem.prepend(cardName, cardPrice)

//     cardItem.dataset.priority = wish.priority
//     if (cardItem.dataset.priority === "high") {
//       cardItem.classList.add("wish-card--high")
//     }
//     else if (cardItem.dataset.priority === "medium") {
//       cardItem.classList.add("wish-card--medium")
//     }
//     else if (cardItem.dataset.priority == "low") {
//       cardItem.classList.add("wish-card--low")
//     }

//     if (wish.isBought) {
//       cardItem.classList.add("wish-card--bought")
//     }

//     cardItem.innerHTML = `
//       <img class="wish-card__img" src="https://ngp-ua.info/wp-content/uploads/2021/04/11-26.jpg" alt="Фото ${wish.name}">
//       <div class="wish-card__content">
//         <h3 class="wish-card__name">${wish.name}</h3>
//         <p class="wish-card__price">${wish.price}</p>
//       </div>
//       <div class="wish-card__action">
//         <button type="button" class="wish-card__action-btn" aria-label="Управління карткою">
//           <svg class="wish-card__action-svg" xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 256 256"><path d="M227.31,73.37,182.63,28.68a16,16,0,0,0-22.63,0L36.69,152A15.86,15.86,0,0,0,32,163.31V208a16,16,0,0,0,16,16H92.69A15.86,15.86,0,0,0,104,219.31L227.31,96a16,16,0,0,0,0-22.63ZM92.69,208H48V163.31l88-88L180.69,120ZM192,108.68,147.31,64l24-24L216,84.68Z"></path></svg>
//         </button>
//         <div class="wish-card__dropdown hidden">
//           <div class="wish-card__dropdown-item">
//             <label>Пріоритет:
//               <select class="wish-card__priority-select">
//                 <option value="high" ${wish.priority === "high" ? "selected" : ""}>Високий</option>
//                 <option value="medium" ${wish.priority === "medium" ? "selected" : ""}>Середній</option>
//                 <option value="low" ${wish.priority === "low" ? "selected" : ""}>Низький</option>
//               </select>
//             </label>
//           </div>
//           <div class="wish-card__dropdown-item">
//             <button type="button" class="wish-card__dropdown-btn" data-action="complete">
//               Позначити як виконане
//             </button>
//           </div>
//         </div>
//       </div>`

//     listContainer.prepend(cardItem)
//     document.querySelector(".total-amount__num").textContent = calcTotalCost(wishes)
//   })
// }

// класичний цикл for: підраховує загальну вартість усіх бажань 
// та класифікує їх (виводить повідомлення) залежно від пріоритету
// let totalCost = 0 
// for (let i = 0; i < wishes.length; i++) {
//   totalCost += wishes[i].price
  
//   if (wishes[i].priority === "Високий") {
//     console.log(`Бажання ${wishes[i].title} має високий пріоритет`)
//   }
//   else {
//     console.log(`Бажання ${wishes[i].title} може почекати`)
//   }
// }
// console.log(`Загальна вартість ${totalCost}`)

// стрілкова функція: перевіряє, чи вписується ціна товару у заданий бюджет
// повертає логічне значення: true або false
// const withinBudget = (price, budget) => price <= budget
// const budget = 5000

// цикл for of: перевіряє кожне бажання на доступність у рамках бюджету, 
// використовуючи стрілкову функцію withinBudget
// for (const wish of wishes) { 
//   const isEnough = withinBudget(wish.price, budget)
//   if (isEnough) {
//     console.log(`Бюджету в ${budget} вистачить на ${wish.title}`)
//   }
//   else {
//     console.log(`Бюджету в ${budget} не вистачить на ${wish.title}`)
//   }
// }
