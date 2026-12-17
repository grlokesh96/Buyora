import { useState } from "react";
import { useStore } from "../store.jsx";
import { apiRequest } from "../lib/api.js";

export default function AuthModal({ open, onClose }) {
    const { saveUser, refreshCart, processQueue, showToast } = useStore();
    const [tab, setTab] = useState("login");
    const [notice, setNotice] = useState(null);

    // login state
    const [loginEmail, setLoginEmail] = useState("");
    const [loginPass, setLoginPass] = useState("");
    const [loginOtpStep, setLoginOtpStep] = useState(false);
    const [loginOtp, setLoginOtp] = useState("");

    // signup state
    const [su, setSu] = useState({ username: "", full_name: "", email: "", password: "" });
    const [signupOtpStep, setSignupOtpStep] = useState(false);
    const [signupOtp, setSignupOtp] = useState("");

    if (!open) return null;

    const note = (message, type) => setNotice({ message, type });

    async function afterLogin(user) {
        saveUser(user);
        await refreshCart(user);
        await processQueue(user);
        onClose();
        showToast(`Welcome back, ${user.username || "User"}`, "success");
    }

    async function doLogin() {
        if (!loginEmail || !loginPass) return note("Enter email and password", "error");
        try {
            const d = await apiRequest("/login/request", {
                method: "POST", body: JSON.stringify({ email: loginEmail, password: loginPass }),
            });
            if (d.otp_required === false) return afterLogin(d.user);
            note("OTP sent to your email", "success");
            setLoginOtpStep(true);
        } catch (e) { note(e.message || "Login failed", "error"); }
    }

    async function doLoginOtp() {
        if (!loginOtp) return note("Enter OTP", "error");
        try {
            const d = await apiRequest("/login/verify", {
                method: "POST", body: JSON.stringify({ email: loginEmail, otp: loginOtp }),
            });
            afterLogin(d.user);
        } catch (e) { note(e.message || "Invalid OTP", "error"); }
    }

    async function doSignup() {
        if (!su.username || !su.email || !su.password) return note("Fill all required fields", "error");
        try {
            await apiRequest("/signup/request", { method: "POST", body: JSON.stringify(su) });
            note("OTP sent. Check email.", "success");
            setSignupOtpStep(true);
        } catch (e) { note(e.message || "Signup failed", "error"); }
    }

    async function doSignupOtp() {
        if (!signupOtp) return note("Enter OTP", "error");
        try {
            await apiRequest("/signup/verify", { method: "POST", body: JSON.stringify({ email: su.email, otp: signupOtp }) });
            note("Account created. Login now.", "success");
            setTimeout(() => {
                setTab("login");
                setLoginEmail(su.email);
                setSignupOtpStep(false);
                note("Account created. Enter password to login.", "success");
            }, 800);
        } catch (e) { note(e.message || "Invalid OTP", "error"); }
    }

    return (
        <div className="overlay open" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="modal-card auth-modal">
                <button className="modal-close" onClick={onClose}>×</button>
                <div className="modal-top">
                    <h2>{tab === "login" ? "Welcome Back" : "Create Account"}</h2>
                    <p>{tab === "login" ? "Login to your Flipkart E-commerce account" : "Sign up to unlock shopping and history"}</p>
                </div>
                <div className="modal-body">
                    <div className="form-tabs">
                        <button className={`form-tab ${tab === "login" ? "active" : ""}`} onClick={() => { setTab("login"); setNotice(null); }}>Login</button>
                        <button className={`form-tab ${tab === "signup" ? "active" : ""}`} onClick={() => { setTab("signup"); setNotice(null); }}>Sign Up</button>
                    </div>

                    {tab === "login" && !loginOtpStep && (
                        <>
                            <div className="field"><label>Email</label><input type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} /></div>
                            <div className="field"><label>Password</label><input type="password" value={loginPass} onChange={(e) => setLoginPass(e.target.value)} /></div>
                            <button className="submit-btn" onClick={doLogin}>Login</button>
                        </>
                    )}
                    {tab === "login" && loginOtpStep && (
                        <>
                            <div className="field"><label>Enter OTP</label><input value={loginOtp} onChange={(e) => setLoginOtp(e.target.value)} /></div>
                            <button className="submit-btn" onClick={doLoginOtp}>Verify OTP</button>
                        </>
                    )}

                    {tab === "signup" && !signupOtpStep && (
                        <>
                            <div className="field"><label>Username</label><input value={su.username} onChange={(e) => setSu({ ...su, username: e.target.value })} /></div>
                            <div className="field"><label>Full name</label><input value={su.full_name} onChange={(e) => setSu({ ...su, full_name: e.target.value })} /></div>
                            <div className="field"><label>Email</label><input type="email" value={su.email} onChange={(e) => setSu({ ...su, email: e.target.value })} /></div>
                            <div className="field"><label>Password</label><input type="password" value={su.password} onChange={(e) => setSu({ ...su, password: e.target.value })} /></div>
                            <button className="submit-btn" onClick={doSignup}>Create Account</button>
                        </>
                    )}
                    {tab === "signup" && signupOtpStep && (
                        <>
                            <div className="field"><label>Enter OTP</label><input value={signupOtp} onChange={(e) => setSignupOtp(e.target.value)} /></div>
                            <button className="submit-btn" onClick={doSignupOtp}>Verify OTP</button>
                        </>
                    )}

                    {notice && <div className={`notice ${notice.type}`}>{notice.message}</div>}
                </div>
            </div>
        </div>
    );
}
