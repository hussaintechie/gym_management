import express from "express";
import {
    addMember,
    getMembers,
    getMemberById,
    updateMember,
    deleteMember
} from "../controllers/memberController.js";

const router = express.Router();

router.post("/add", addMember);
router.post("/list", getMembers);
router.post("/get", getMemberById);
router.post("/update", updateMember);
router.post("/delete", deleteMember);

export default router;
