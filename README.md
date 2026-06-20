# יומן כאבי ראש 🌙

אפליקציית מעקב עדינה אחר כאבי ראש — דיווח, היסטוריה, ותובנות אוטומטיות לזיהוי דפוסים.
בנויה ב‑React + Vite. הנתונים נשמרים מקומית בדפדפן (localStorage), עם אפשרות גיבוי ושחזור לקובץ.

## הרצה מקומית

דרוש Node.js (גרסה 18 ומעלה).

```bash
npm install
npm run dev
```

לבנייה לפרודקשן:

```bash
npm run build      # התוצאה נכנסת לתיקיית dist/
npm run preview    # תצוגה מקומית של הבנייה
```

## פריסה ל‑Vercel (Deploy)

### אפשרות א׳ — דרך GitHub (מומלץ, עם עדכון אוטומטי)
1. צרי repository חדש ב‑GitHub.
2. דחפי את הקוד:
   ```bash
   git remote add origin https://github.com/<USERNAME>/<REPO>.git
   git branch -M main
   git push -u origin main
   ```
3. ב‑[vercel.com](https://vercel.com) → **Add New… → Project → Import** את ה‑repo.
4. Vercel מזהה אוטומטית Vite (Build: `vite build`, Output: `dist`). לוחצים **Deploy**.
5. כל `git push` עתידי יפרוס גרסה חדשה אוטומטית.

### אפשרות ב׳ — דרך Vercel CLI
```bash
npm i -g vercel
vercel login
vercel          # פריסת תצוגה מקדימה
vercel --prod   # פריסה לפרודקשן
```

## מבנה הפרויקט
```
headache-journal/
├─ index.html          # נקודת הכניסה של Vite
├─ package.json
├─ vite.config.js
└─ src/
   ├─ main.jsx         # mount של React
   ├─ App.jsx          # כל לוגיקת האפליקציה והממשק
   └─ index.css        # פונטים וסגנונות בסיס
```
