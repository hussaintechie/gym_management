import express from "express";
import { login,signup,forgetPassword,resetPassword } from "../controllers/authControllers.js";

const router = express.Router();

router.post("/login", login);
router.post("/signup",signup)
router.post("/forgetPassword",forgetPassword)
router.post("/resetPassword",resetPassword)

export default router;
