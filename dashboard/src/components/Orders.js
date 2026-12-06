import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { apiUrl } from "../utils/api";

const Orders = () => {
  const [orders, setOrders] = useState(null);

  useEffect(() => {
    axios
      .get(apiUrl("/allOrders"))
      .then((res) => setOrders(res.data))
      .catch(() => setOrders([]));
  }, []);

  if (orders === null) {
    return <p>Loading...</p>;
  }

  if (orders.length === 0) {
    return (
      <div className="orders">
        <div className="no-orders">
          <p>You haven't placed any orders today</p>

          <Link to={"/"} className="btn">
            Get started
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <h3 className="title">Orders ({orders.length})</h3>

      <div className="order-table">
        <table>
          <tbody>
            <tr>
              <th>Time</th>
              <th>Instrument</th>
              <th>Type</th>
              <th>Qty.</th>
              <th>Price</th>
            </tr>
            {orders.map((order) => (
              <tr key={order._id}>
                <td>{order.createdAt ? new Date(order.createdAt).toLocaleString() : "-"}</td>
                <td>{order.name}</td>
                <td className={order.mode === "BUY" ? "profit" : "loss"}>{order.mode}</td>
                <td>{order.qty}</td>
                <td>{Number(order.price).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default Orders;
