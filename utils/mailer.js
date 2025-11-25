import nodemailer from "nodemailer";
import dotenv from "dotenv";
dotenv.config();

export const sendmail = async (to, subject, html) => {
    try {
        const Transporter = nodemailer.createTransport({
            service: "gmail",
            auth: {
                user: process.env.EMAIL,
                pass: process.env.PASSWORD
            }
        });

        await Transporter.sendMail({
            from: process.env.EMAIL,
            to,
            subject,
            html,
        });

        return true;

    } catch (err) {
        console.log("error:", err);
        return false;
    }
};
