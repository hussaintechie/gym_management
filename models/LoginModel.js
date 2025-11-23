import { masterDB } from "../config/masterDB.js";

export const LoginModel = {
    findByEmail: async (email) => {
        const query = `SELECT * FROM tbl_login WHERE login_email = $1`;
        const result = await masterDB.query(query, [email]);
        return result.rows[0];
    },

    getConfig: async (gym_id) => {
        const query = `SELECT * FROM tbl_config WHERE gym_id = $1`;
        const result = await masterDB.query(query, [gym_id]);
        return result.rows[0];
    }
};
