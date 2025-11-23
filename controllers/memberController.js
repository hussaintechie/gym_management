import { LoginModel } from "../models/LoginModel.js";
import { getTenantDB } from "../config/tenantDB.js";

// ⭐ Helper: get tenant DB from gym_id
async function getDB(gym_id) {
    const conf = await LoginModel.getConfig(gym_id);
    if (!conf) throw new Error("Gym DB config not found");
    return getTenantDB(conf);
}

// =====================
//  ADD MEMBER
// =====================
export const addMember = async (req, res) => {
    try {
        const { gym_id, member_name, member_email, member_phone, member_area } = req.body;

        const db = await getDB(gym_id);

        const sql = `
            INSERT INTO tbl_member 
            (member_name, member_email, member_phone, member_area, member_active) 
            VALUES ($1, $2, $3, $4, TRUE)
            RETURNING member_id
        `;

        const result = await db.query(sql, [
            member_name, member_email, member_phone, member_area
        ]);

        res.json({
            message: "Member added successfully",
            member_id: result.rows[0].member_id
        });

    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error adding member", error: err.message });
    }
};

// =====================
//  GET ALL MEMBERS
// =====================
export const getMembers = async (req, res) => {
    try {
        const { gym_id } = req.body;

        const db = await getDB(gym_id);

        const result = await db.query("SELECT * FROM tbl_member ORDER BY member_id DESC");

        res.json(result.rows);

    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error fetching members", error: err.message });
    }
};

// =====================
//  GET SINGLE MEMBER
// =====================
export const getMemberById = async (req, res) => {
    try {
        const { gym_id, member_id } = req.body;

        const db = await getDB(gym_id);

        const result = await db.query(
            "SELECT * FROM tbl_member WHERE member_id = $1",
            [member_id]
        );

        res.json(result.rows[0]);

    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error fetching member", error: err.message });
    }
};

// =====================
//  UPDATE MEMBER
// =====================
export const updateMember = async (req, res) => {
    try {
        const { gym_id, member_id, member_name, member_email, member_phone, member_area, member_active } = req.body;

        const db = await getDB(gym_id);

        const sql = `
            UPDATE tbl_member SET 
                member_name = $1,
                member_email = $2,
                member_phone = $3,
                member_area = $4,
                member_active = $5
            WHERE member_id = $6
        `;

        await db.query(sql, [
            member_name, member_email, member_phone, member_area, member_active, member_id
        ]);

        res.json({ message: "Member updated successfully" });

    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error updating member", error: err.message });
    }
};

// =====================
//  DELETE MEMBER
// =====================
export const deleteMember = async (req, res) => {
    try {
        const { gym_id, member_id } = req.body;

        const db = await getDB(gym_id);

        await db.query("DELETE FROM tbl_member WHERE member_id = $1", [member_id]);

        res.json({ message: "Member deleted successfully" });

    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error deleting member", error: err.message });
    }
};
