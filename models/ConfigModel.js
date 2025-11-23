import bcrypt from "bcrypt";
import { LoginModel } from "../models/LoginModel.js";
import { getTenantDB } from "../config/tenantDB.js";

export const login = async (req, res) => {
    const { email, password } = req.body;

    try {
        // Step 1: Check login in master DB
        const user = await LoginModel.findByEmail(email);
        if (!user) return res.status(400).json({ message: "Email not found" });

        // Step 2: Validate password
        const match = await bcrypt.compare(password, user.login_password);
        if (!match) return res.status(400).json({ message: "Incorrect password" });

        // Step 3: Get tenant DB config
        const conf = await LoginModel.getConfig(user.gym_id);

        // Step 4: Connect to tenant DB
        const gymDB = getTenantDB(conf);

        // Step 5: Example query inside gym DB
        const members = await gymDB.query("SELECT COUNT(*) AS total FROM tbl_member");

        res.json({
            message: "Login Successful",
            gym_id: user.gym_id,
            total_members: members.rows[0].total
        });

    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Server Error" });
    }
};
