import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

function App() {
  const [status, setStatus] = useState("init");
  const [username, setUsername] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const state = params.get("state");

    if (code) {
      fetch("http://auth.test:4000/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, client_id: "app1" }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.access_token) {
            localStorage.setItem("app1_token", data.access_token);
            localStorage.setItem("app1_user", data.username || "");
            setUsername(data.username);
            setStatus("logged_in");

            const u = new URL(window.location.href);
            u.searchParams.delete("code");
            u.searchParams.delete("state");
            window.history.replaceState({}, "", u.pathname);
          } else {
            setStatus("error");
          }
        })
        .catch((err) => {
          console.error(err);
          setStatus("error");
        });
    } else {
      const token = localStorage.getItem("app1_token");
      const user = localStorage.getItem("app1_user");
      if (token) {
        setUsername(user);
        setStatus("logged_in");
      } else setStatus("logged_out");
    }
  }, []);

  const startLogin = () => {
    const redirect = encodeURIComponent("http://app1.test:3001/callback");
    const state = Math.random().toString(36).substring(2, 15);
    const url = `http://auth.test:4000/authorize?client_id=app1&redirect_uri=${redirect}&state=${state}`;
    window.location.href = url;
  };

  const goToApp2 = () => {
    window.location.href = "http://app2.test:3002";
  };

  return (
    <div style={{ padding: 20 }}>
      <h1>APP1</h1>
      {status === "init" && <div>Checking...</div>}
      {status === "logged_out" && (
        <>
          <div>Not logged in</div>
          <button onClick={startLogin}>Login (go to auth)</button>
        </>
      )}
      {status === "logged_in" && (
        <>
          <div>Logged in as: {username}</div>
          <button onClick={goToApp2}>Go to APP2</button>
        </>
      )}
      {status === "error" && <div>Error during login</div>}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
