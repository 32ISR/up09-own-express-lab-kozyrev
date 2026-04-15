const express = require("express")
const db = require("./db")
const bcr = require("bcryptjs")
const jwt = require("jsonwebtoken")
const SECRET = "qwertyuiopasdfghjklmnbvcxzxcvbnm741852asdfcvgbnm96"
const app = express()
const cors = require("cors")
app.use(cors())
app.use(express.json())
const PORT = 3000

//Тестовые данные

const adminExists = db.prepare("SELECT id FROM user WHERE username = ?").get("admin")
if (!adminExists) {
  const salt = bcr.genSaltSync(10)
  const hash = bcr.hashSync("admin123", salt)
  db.prepare(`
    INSERT INTO user (username, password, email, role)
    VALUES(?,?,?,?)
  `).run("admin", hash, "admin@mail.ru", "admin")
}

//РЕГИСТРАЦИЯ И ТП

const auth = (req,res,next) => {
    const authHeader = req.headers.authorization
    if (!authHeader) {
        return res.status(401).json({error:"Failed take token"})
    }
    const token = authHeader.split(" ")[1]
    if (!token) {
        return res.status(401).json({error:"Ivalid token format"})
    }
    try {
        const decoded = jwt.verify(token, SECRET)
        req.user = decoded
        next()
    } catch (error) {
        return res.status(403).json({error: "invalid token"})
    }
}

app.get("/", (req,res) =>{
    return res.status(200).json({text:"joe"})
})

//ЮЗЕРЫ

app.post("/auth/login", (req,res)=>{
    try {
        const{username,password} = req.body

        if (!username||!password) {
            return res.status(400).json({error:"."})
        }

        const user = db.prepare("SELECT * FROM user WHERE username = ?").get(username)

        const exists = db.prepare(
            "SELECT id FROM user WHERE username = ?"
        ).get(username)
        if(!exists) return res.status(400).json({error: "Netu polzovatela"})       

        const valid = bcr.compareSync(password, user.password)
        if (!valid) {
            return res.status(401).json({error:"Nepravilniy password"})
        }

        const {password: _, ...safeUser} = user
        
        const token = jwt.sign({...safeUser}, SECRET, {expiresIn: "24h"})
        res.status(200).json({success: true, token, user: safeUser})

    } catch (error) {
        console.error(error)
        return res.status(500).json({error:"Oshipka"})
    }
})

app.post("/auth/register", (req,res)=>{
    try {
        const{username,password,email} = req.body

        if (!username||!password) {
            return res.status(400).json({error:"nepravilno"})
        }

        if(username.lenght<3){
            return res.status(400).json({error:"korotkoe name"})
        }

        if(password.lenght<6){
            return res.status(400).json({error:"korotkiy parol"})
        }

        const exists = db.prepare(
            "SELECT id FROM user WHERE username = ?"
        ).get(username)

        if(exists) return res.status(400).json({error: "Такой пользователь существует"})
        const salt = bcr.genSaltSync(10)
        const hash = bcr.hashSync(password,salt)
        const role = "user"
        const info = db.prepare(`
            INSERT INTO user (username, password, email, role)
            VALUES(?,?,?,?)
            `).run(username.trim(),hash,email.trim(),role)

        const newUser = db.prepare(`SELECT * FROM user WHERE id = ?`).get(info.lastInsertRowid)

        const {password: _, ...safeUser} = newUser

        const token = jwt.sign({...safeUser}, SECRET, {expiresIn: "24h"})
        res.status(201).json({success: true, token, user: safeUser})
    } catch (err) {
        console.error(err)
        return res.status(500).json({error:"Failed to fetch"})
    }
})

app.get("/auth/profile", auth, (req,res)=>{
    try {
        const user_info = db.prepare("SELECT id, username, email, role, createdAt FROM user WHERE id=?").get(req.user.id)
        return res.status(200).json(user_info)
    } catch (error) {
        console.error(err)
        return res.status(500).json({error:"Failed to fetch"})
    }
})

// Локации

app.put("/api/locations/:id", auth, (req,res)=>{
    try {
        const {id} = req.params
        
        const changed = db.prepare("SELECT * FROM locations WHERE id = ?").get(id)

        if (!changed) {
            return res.status(404).json({error:"Такой статьи нет"})
        }

        if (changed.userId !==req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({error:"Нельзя редактировать не свой объект"})
        }

        const {title, description, act} = req.body

        const new_info = db.prepare(`
            UPDATE locations SET (title,description,act,createBy)
            VALUES(?,?,?,?)
            `).run(title.trim(),description.trim(), act.trim(), req.user.id)

        const updLoc = db.prepare("SELECT * FROM locations WHERE id = ?").get(new_info.lastInsertRowid)
        return res.status(201).json(updLoc)

    } catch (error) {
        console.error(error)
        return res.status(500).json({error:"chto-to ne tak"})
    }
})

app.delete("/api/locations/:id", auth, (req, res) =>{
    try {
        const {id} = req.params
        
        const victim = db.prepare("SELECT * FROM locations WHERE id = ?").get(id)

        if (!victim) {
            return res.status(404).json({error:"Такой статьи нет"})
        }

        console.log(victim);
        

        if (victim.createdBy !==req.user.id) {
            return res.status(403).json({error:"Нельзя удалить не свой объект"})
        }
        db.prepare("DELETE FROM locations WHERE id=?").run(id)
        return res.status(200).json({error:"Успешно удалено"})

    } catch (error) {
        console.error(error)
        return res.status(500).json({error:"chto-to ne tak"})
    }
})

app.get("/api/locations", (req,res)=>{
    try{
        const items = db.prepare(
            "SELECT * FROM locations ORDER BY createdAt DESC"
        ).all()
        return res.status(200).json(items)
    } catch (err){
        console.error(err)
        return res.status(500).json({error:"Failed to fetch"})
    }
})

// 1 - book
// 2 - reviews
// return res.status(200).json({...book, reviews})

app.get("/api/locations/:id", (req,res)=>{
    try {
        const {id} = req.params
        const location = db.prepare(
            "SELECT * FROM locations WHERE id = ?"
        ).get(id)
        const locationEnemies = db.prepare(
            "SELECT * FROM enemies WHERE locationId = ?"
        ).all(id)
        return res.status(200).json({...location, locationEnemies})
    } catch (error) {
        console.error(error)
        return res.status(500).json({error:"Failed to fetch"})
    }
})

app.post("/api/locations", auth, (req,res)=>{
    console.log(req.body)
    try{
        const {title, description, act} = req.body

        if(!title || !title.trim()){
            return res.status(400).json({error: "Название отсудствует"})
        }
        if(!description || !description.trim()){
            return res.status(400).json({error: "Описание отсудствует"})
        }
        if(!act || !act.trim()){
            return res.status(400).json({error: "Акт не указан"})
        }

        const info = db.prepare(`
            INSERT INTO locations (title,description,act,createdBy)
            VALUES(?,?,?,?)
            `).run(title.trim(),description.trim(),act.trim(), req.user.id)

        const newItem = db.prepare("SELECT * FROM locations WHERE id = ?").get(info.lastInsertRowid)
        return res.status(201).json(newItem)
    } catch(err){
        console.error(err)
        return res.status(500).json({error:"Failed to fetch"})
    }
});

// Вражины

app.post("/api/locations/:id/enemies", auth, (req,res)=>{
        console.log(req.body)
    try{
        const {name, hp, damage, type, act, required, difficulty, drop} = req.body

        const info = db.prepare(`
            INSERT INTO enemies (locationId, userId, name, hp, damage, type, act, required, difficulty, moneydrop)
            VALUES(?,?,?,?,?,?,?,?,?,?)
            `).run(req.params.id ,req.user.id, name.trim(), hp.trim(), damage.trim(), type.trim(), act.trim(), required.trim(), difficulty.trim(), moneydrop.trim())

        const newItem = db.prepare("SELECT * FROM enemies WHERE id = ?").get(info.lastInsertRowid)
        return res.status(201).json(newItem)
    } catch(err){
        console.error(err)
        return res.status(500).json({error:"Failed to fetch"})
    }
})

app.get("/api/locations/:id/enemies", (req,res)=>{
    const {id} = req.params
    try{
        const locationEnemies = db.prepare(
            "SELECT * FROM enemies WHERE locationId = ?"
        ).all(id)
        if (!locationEnemies) {
            return res.status(404).json({error:"Для этой книги нету отзывов"})
        }
        return res.status(200).json(locationEnemies)
    } catch (err){
        console.error(err)
        return res.status(500).json({error:"Failed to fetch"})
    }
})

app.delete("/api/enemies/:id", auth, (req,res)=>{
    try {
        const {id} = req.params
        
        const victim = db.prepare("SELECT * FROM enemies WHERE id = ?").get(id)

        if (!victim) {
            return res.status(404).json({error:"Моб не найден"})
        }

        if (victim.userId !==req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({error:"Нельзя удалить не свою статью"})
        }
        db.prepare("DELETE FROM enemies WHERE id=?").run(id)
        return res.status(200).json({error:"Успешно удалено"})

    } catch (error) {
        console.error(error)
        return res.status(500).json({error:"chto-to ne tak"})
    }
})

//АДМИНЫ

app.get("/api/admin/user", auth, (req,res)=>{
    if (!['admin'].includes(req.user.role)) {
        return res
            .status(403)
            .json({ message: 'Доступ запрещен: недостаточно прав' })
    }
    try {
        const all_users_info = db.prepare("SELECT * FROM user").all()
        return res.status(200).json(all_users_info)
    } catch (error) {
        console.error(err)
        return res.status(500).json({error:"Failed to fetch"})
    }
})
app.delete("/api/admin/user/:id", auth, (req,res)=>{
    if (!['admin'].includes(req.user.role)) {
        return res
            .status(403)
            .json({ message: 'Доступ запрещен: недостаточно прав' })
    }
    try {
        const {id} = req.params
        
        const victim = db.prepare("SELECT * FROM user WHERE id = ?").get(id)

        if (!victim) {
            return res.status(404).json({error:"Пользователя не найдено"})
        }
        db.prepare("DELETE FROM user WHERE id=?").run(id)
        return res.status(200).json({error:"Успешно удалено"})

    } catch (error) {
        console.error(error)
        return res.status(500).json({error:"chto-to ne tak"})
    }
})

app.listen(PORT)