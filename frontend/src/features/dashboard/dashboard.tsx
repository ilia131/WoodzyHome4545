"use client";

import Link from "next/link";
import { skipToken } from "@reduxjs/toolkit/query";
import { LogoutButton, RenewSessionButton } from "@/features/auth/customer-auth";
import { useAppSelector } from "@/state/provider";
import { selectCurrentUser } from "@/features/auth/state";
import { DataTable, value, type Columns } from "@/shared/ui/data-table";
import { Panel } from "@/shared/ui/panel";
import type { Row } from "@/lib/private-api";
import type { ReactNode } from "react";
import { dashboardApi } from "./api";
import { orderColumns, paymentColumns } from "./columns";

const number = new Intl.NumberFormat("fa-IR");
function Preview({ rows, columns, actions }: { rows?: Row[]; columns: Columns; actions?: (row: Row) => ReactNode }) {
  return rows ? <DataTable rows={rows} columns={columns} actions={actions}/> :
    <p role="status">دریافت اطلاعات این بخش ممکن نبود.</p>;
}

export function Dashboard({ version }: { version: string }) {
  const user = useAppSelector(selectCurrentUser);
  const key = user ? { accountId: user.id, version } : skipToken;
  const { currentData: overview, isError, error, refetch } = dashboardApi.useDashboardQuery(key);
  const { currentData: data, isFetching, refetch: retryPreviews } = dashboardApi.useDashboardPreviewsQuery(key);
  if (isError) return <Panel title="داشبورد"><p role="alert">
    {error && "message" in error ? error.message : "دریافت داشبورد ممکن نبود."}
  </p>{error && "status" in error && error.status === 401 ? <RenewSessionButton/> :
    <button className="chips-button" onClick={() => void refetch()}>تلاش دوباره</button>}</Panel>;
  if (!overview) return <p role="status">در حال بارگذاری داشبورد…</p>;
  const info = overview.overview;
  return <><Panel title={"خوش آمدید " + info.profile.first_name}>
    <p>{value(info, "profile.phone")} · {value(info, "profile.email")}</p>
    <div className="actions"><Link href="/account/profile">ویرایش حساب</Link><Link href="/addresses">آدرس‌های من</Link></div>
    <div className="metric-grid">
      <Link href="/favorites"><strong>{number.format(info.favorite_count)}</strong>علاقه‌مندی</Link>
      <Link href="/account/activity"><strong>{number.format(info.reviews.count)}</strong>دیدگاه</Link>
      <Link href="#notifications"><strong>{number.format(info.notifications.unread_count)}</strong>اعلان خوانده‌نشده</Link>
    </div>
    <LogoutButton/></Panel>
    {!data && (isFetching ? <p id="notifications" role="status">در حال دریافت جزئیات حساب…</p> :
      <p id="notifications" role="status">دریافت جزئیات حساب ممکن نبود. <button className="chips-button" onClick={() => void retryPreviews()}>تلاش دوباره</button></p>)}
    {data && <>
    <div id="notifications"><Panel title="اعلان‌ها"><Preview rows={data.notifications?.results} columns={[["title","عنوان"],["body","پیام"],["is_read","دیده شده"]]}/></Panel></div>
    <Panel title="سفارش‌های اخیر">{data.orders && <p>تعداد کل سفارش‌ها {number.format(data.orders.count)}</p>}
      <Preview rows={data.orders?.results} columns={orderColumns} actions={row => <Link href={"/account/orders?id=" + row.id}>جزئیات</Link>}/></Panel>
    <Panel title="پرداخت‌های اخیر"><Preview rows={data.payments?.results} columns={paymentColumns}/></Panel>
    <Panel title="آدرس‌ها"><Preview rows={data.addresses?.results} columns={[["city","شهر"],["address_line","نشانی"],["is_default","پیش‌فرض"]]}/></Panel>
    <Panel title="جست‌وجوهای اخیر"><Preview rows={data.searches?.results} columns={[["term","عبارت"]]}/></Panel>
    <Panel title="علاقه‌مندی‌های اخیر"><Preview rows={data.favorites?.results} columns={[["title","محصول"]]} actions={row => <Link href={"/products/" + encodeURIComponent(String(row.slug))}>مشاهده محصول</Link>}/></Panel>
    <Panel title="بازدیدهای اخیر"><Preview rows={data.views?.results} columns={[["product.title","محصول"],["viewed_at","زمان"]]}/></Panel>
    </>}
  </>;
}
