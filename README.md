# ТОРГ — 60 секунд, щоб вибити ціну

Міні-гра про переговори для фрілансерів. Клієнт називає суму й тисне; ти називаєш свою, фіксуєш аванс і ліміт правок. Три персонажі, 4 раунди, результат у грн/год і оцінка S–D.

Грай: https://vo1ic.github.io/torg/

Весь код — статичний HTML + JS, без сервера й реєстрації. Логіка в `engine.js`, тестується в Node:

```
node -e "const T=require('./engine.js'); let g=T.createGame('skrudzh'); g=T.counter(g,20000,{advance:true,revisions:true}); console.log(g.status, T.score(g).rating)"
```

Ліцензія MIT.
