'use client';
import { store } from "@/store/store";
import { Provider } from "react-redux";
import { ToastContainer } from "react-toastify";
import type { ChildrenProps } from "@/types/components/common-type";

export default function MainLayout({ children }: ChildrenProps) {

  return (
    <>
      <ToastContainer />
      <Provider store={store}>
        {children}
      </Provider>
    </>
  )
}
