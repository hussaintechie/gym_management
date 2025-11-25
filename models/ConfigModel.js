import { masterDB } from "../config/masterDB.js";

export const ConfigModel = {
    getConfig: async (gym_id) => {
        const res = await masterDB.query(
            "SELECT * FROM tbl_config WHERE gym_id=$1",
            [gym_id]
        );
        return res.rows[0];
    },

    insertConfig: async ({ gym_id, dbName }) => {
        await masterDB.query(
            `INSERT INTO tbl_config
            (gym_id, host, port, user_name, user_password, gym_database_name)
            VALUES ($1, 'localhost', 5433, 'postgres', 'root', $2)`,
            [gym_id, dbName]
        );
    }
};
