// English for the texts used before the city loads: everything launch.ts imports
// at once. Each player downloads it, so keep the rest in en.ts.
export default {
  // changeRequestPanel.ts
  'Запросити зміни':'Request a change',
  'Повторити':'Try again',
  'Запоріжжя':'Zaporizhzhia',
  // games/index.ts
  'Готово!':'Done!',
  // landscape.ts
  'На комп’ютері гра працює плавніше й керувати зручніше.':'The game runs smoother and is easier to control on a computer.',
  // loadingTips.ts
  'За кермом':'At the wheel',
  'Натисніть Z, щоб побачити дорогу з місця водія.':'Press Z to see the road from the driver’s seat.',
  'Торкніться камери в авто, щоб побачити дорогу з місця водія.':'Tap the camera in the car to see the road from the driver’s seat.',
  'Пішки містом':'On foot',
  'Зупиніться й натисніть F, щоб вийти з авто та прогулятися.':'Stop and press F to get out and explore on foot.',
  'Зупиніться й торкніться «Вийти», щоб прогулятися містом.':'Stop and tap “Exit” to explore the city on foot.',
  'Інше авто':'Change cars',
  'Натисніть V, щоб вибрати іншу машину.':'Press V to choose another car.',
  'Відкрийте «Транспорт», щоб вибрати іншу машину.':'Open “Transport” to choose another car.',
  // launch.ts
  'Натисніть будь-яку клавішу, щоб поїхати':'Press any key to go',
  'Торкніться, щоб поїхати':'Tap to go',
  'Їхати':'Drive',
  'Миша':'Mouse',
  'Озиратися':'Look around',
  'Вийти з авто':'Get out of the car',
  'Мапа':'Map',
  'Зліва джойстик: газ і кермо':'Joystick on the left: gas and steering',
  'Справа гальмо й огляд':'Brake and view on the right',
  // menu.ts
  'Грати':'Play',
  'Код гри на GitHub':'Game code on GitHub',
  // portal/gates.ts
  'Львів':'Lviv',
  'Одеса':'Odesa',
  'Бровари':'Brovary',
  // radio.ts
  'Хіт FM · Українські хіти':'Hit FM · Ukrainian hits',
  'KISS FM · Українська музика':'KISS FM · Ukrainian music',
  'Увімкнути звук':'Turn sound on',
  'Вимкнути звук':'Turn sound off',
  'Прямий ефір':'Live radio',
  'Станції гри':'Game stations',
  'Наступна станція':'Next station',
  'У водія грає':'The driver is playing',
  'Музику вимкнено в налаштуваннях':'Music is turned off in the settings',
  'Вимкнути радіо':'Turn the radio off',
  'Увімкнути радіо':'Turn the radio on',
  'Прямий ефір недоступний · грає':'Live radio is unavailable · now playing',
  'Радіо вимкнено':'Radio off',
  // startup.ts
  'Завантаження триває довше, ніж зазвичай. Перевірте з’єднання або спробуйте ще раз.':'Loading is taking longer than usual. Check your connection or try again.',
  'Завантаження міста':'Loading the city',
  'Завантажуємо мапу Запоріжжя':'Loading the map of Zaporizhzhia',
  'Готуємо моделі й текстури':'Preparing models and textures',
  'Будуємо вулиці й будинки':'Building streets and houses',
  'Налаштовуємо освітлення':'Setting up the light',
  'Малюємо перші кадри':'Drawing the first frames',
  'Завантажуємо мапу району':'Loading the district map',
  'Готуємо стартову вулицю':'Preparing the first street',
  'Додаємо деталі вулиці':'Adding street details',
  'Обробляємо дані мапи':'Reading the map data',
  'Перший запуск може тривати довше.':'The first start may take longer.',
  'Чекаємо на дані мапи. Перевірте з’єднання.':'Waiting for map data. Check your connection.',
  'Підготовка графіки може зайняти кілька хвилин.':'Preparing the graphics can take a few minutes.',
  'Гра обробляє дані міста. Залиште вкладку відкритою.':'The game is processing city data. Keep this tab open.',
  'Не вдалося завантажити місто. Перевірте з’єднання й спробуйте ще раз.':'Could not load the city. Check your connection and try again.'
} as Readonly<Record<string,string>>
