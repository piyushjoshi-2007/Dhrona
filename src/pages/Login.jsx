import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase/config";
import toast from "react-hot-toast";

export default function Login() {
  const [isSignup, setIsSignup] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (isSignup) {
        const res = await createUserWithEmailAndPassword(auth, email, password);
        await setDoc(doc(db, "users", res.user.uid), {
          uid: res.user.uid,
          name,
          email,
          role: "student",
          teamId: null,
        });
        toast.success("Account ban gaya bhai!");
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        toast.success("Welcome back!");
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md p-8 rounded-2xl bg-slate-900 border border-slate-800">
        <h1 className="text-2xl font-bold text-indigo-400 text-center">
          PBL Portal
        </h1>
        <p className="text-sm text-slate-400 text-center mt-1">
          {isSignup ? "Naya student account banao" : "Apne account mein login karo"}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {isSignup && (
            <input
              type="text"
              placeholder="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-indigo-500 outline-none"
            />
          )}
          <input
            type="email"
            placeholder="College Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-indigo-500 outline-none"
          />
          <input
            type="password"
            placeholder="Password (min 6 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            className="w-full px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-indigo-500 outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold transition disabled:opacity-50"
          >
            {busy ? "Please wait..." : isSignup ? "Create Account" : "Login"}
          </button>
        </form>

        <p className="text-sm text-slate-400 text-center mt-5">
          {isSignup ? "Already account hai?" : "Naye ho yahan?"}{" "}
          <button
            onClick={() => setIsSignup(!isSignup)}
            className="text-indigo-400 hover:underline font-medium"
          >
            {isSignup ? "Login karo" : "Signup karo"}
          </button>
        </p>
      </div>
    </div>
  );
}