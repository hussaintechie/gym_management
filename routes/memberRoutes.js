import express from "express";
import {
    addPackage,addMemberFull,monthlyReport
    
} from "../controllers/memberController.js";

const router = express.Router();

router.post("/add", addPackage);
router.post("/addMemberFull",addMemberFull)
router.post("/monthlyReport",monthlyReport)


export default router;
