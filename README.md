Для старта проектов

node index.js
npm run start
npm run start

Чтобы симулировать разные домены на localhost, нужно добавлять записи в /etc/hosts (Linux / macOS) или C:\Windows\System32\drivers\etc\hosts (Windows).
Добавь эти строки:

127.0.0.1 auth.test
127.0.0.1 app1.test
127.0.0.1 app2.test


(можно выбрать любой .test/.local имя; .test безопасно для тестов.)
После этого браузер будет воспринимать http://app1.test:3001, http://app2.test:3002, http://auth.test:4000 как разные хосты, но у тебя всё будет на 127.0.0.1.

Запускаем  http://app1.test:3001.
→ Попадаем на http://auth.test:4000/authorize?.... Вводим alice / password (они подставлены по умолчанию).
→ Auth установит cookie auth_session для auth.test, и сделает redirect обратно на http://app1.test:3001/callback?code=....
→ App1 автоматически обменяет code → access_token и отобразит «Logged in as: alice».

переходим по нажатию в Go to APP2 (переход на http://app2.test:3002).
→ App2 видит, что у него нет локального токена, поэтому  делаем redirect на http://auth.test:4000/authorize?client_id=app2....
→ Браузер открывает auth.test:4000 — здесь отправляется cookie auth_session (потому что это тот же auth домен). Auth видит активную сессию и не показывает форму логина — сразу создаёт code и редиректит обратно: http://app2.test:3002/callback?code=....
→ App2 обменивает код через /token → получает свой access_token и начинает показывать «Logged in as: alice».

Таким образом пользователь логинится один раз, а оба приложения получают свои access tokens через стандартные редиректы.