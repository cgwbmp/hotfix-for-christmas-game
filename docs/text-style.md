# Text style

<!--
Naming rules (SPEC "Messages, text and languages"):
- Russian keeps the same world: Санта (never Дед Мороз).
- Names in Russian messages are transliterated: Мэри, Нова, Пип, Сноуволл.
- The chat name stays in Latin in both languages: #incident-xmas-eve.
- Russian title: «Хотфикс для Рождества».
- Reindeer names from the 1823 poem (RU draft, owner proofreads in T-084): Дэшер, Дэнсер, Прэнсер, Виксен, Комет, Кьюпид, Доннер, Блитцен.
- The lead reindeer's name is redacted until navigation is solved; never hint at an old name.
-->

All player-facing text lives in `src/i18n/en.json` and `src/i18n/ru.json`, one flat key per string. `en.json` is the source of truth for the key type; both files must have the same keys and the same `{param}` placeholders (unit test).

- Each chat message is 1–3 sentences.
- Plurals: add `key.one`, `key.few`, `key.many`, `key.other` and pass a numeric `count` param.
- The Russian text is a draft until the owner's proofread (T-084).
