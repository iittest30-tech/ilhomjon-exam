const BASE_URL = "https://feedback-api-ylr4.onrender.com";

async function request(endpoint, method, data) {
  try {
    const options = { method: method || "GET" };
    if (data) {
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(data);
    }

    const response = await fetch(BASE_URL + "/" + endpoint, options);
    if (!response.ok) return null;
    if (method === "DELETE") return true;
    const text = await response.text();
    return text ? JSON.parse(text) : true;
  } catch (error) {
    console.error(error.message);
    return null;
  }
}

export function getData(endpoint) {
  return request(endpoint);
}

export function postData(endpoint, data) {
  return request(endpoint, "POST", data);
}

export function patchData(endpoint, data) {
  return request(endpoint, "PATCH", data);
}

export function deleteData(endpoint, id) {
  return request(endpoint + (id ? "/" + id : ""), "DELETE");
}

