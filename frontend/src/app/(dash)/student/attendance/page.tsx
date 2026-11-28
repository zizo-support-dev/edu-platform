"use client";

import { useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import { Alert, Loader } from "@/components/ui";
import { AttendanceView, type AttendanceData } from "@/components/AttendanceView";

export default function StudentAttendancePage() {
  const [data, setData] = useState<AttendanceData | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<AttendanceData>("/student/attendance").then(setData).catch((e) => setError(apiMessage(e))); }, []);
  if (error) return <Alert type="error">{error}</Alert>;
  if (!data) return <Loader />;
  return <AttendanceView data={data} />;
}
