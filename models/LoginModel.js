import { masterDB } from "../config/masterDB.js";

export const LoginModel = {
    findByEmail: async (email) => {
        const res = await masterDB.query(
            "SELECT * FROM tbl_login WHERE login_email = $1",
            [email]
        );
        return res.rows[0];
    },

    createLogin: async (gym_id, email, password) => {
        await masterDB.query(
            `INSERT INTO tbl_login (gym_id, login_email, login_password, login_role)
             VALUES ($1, $2, $3, 'owner')`,
            [gym_id, email, password]
        );
    },

    updatePassword: async (email, newPassword) => {
        await masterDB.query(
            "UPDATE tbl_login SET login_password=$1 WHERE login_email=$2",
            [newPassword, email]
        );
    }
};
