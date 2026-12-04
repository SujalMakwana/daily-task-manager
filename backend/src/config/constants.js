const CLIENT_LIST = [
  "All Client",
  "Test",
  "FMX Test",
  "FMX",
  "Brigade",
  "Raheja",
  "Oberoi",
  "NTT",
  "Sify",
  "Godrej",
  "CBRE",
  "Pulse",
  "Abante",
  "DLF",
  "Sony",
  "Empower",
  "Bennett",
  "Pheonix",
  "RDBPTP",
  "Impetus",
  "GT",
  "Leela",
  "ISS",
  "SGGSC",
  "Virdis",
  "Alembic",
  "Bharti",
  "Retailer",
  "Yashobhoomi",
  "SGGSCIT",
  "Jio",
  "Vertiv",
  "JSW",
  "Marriott",
  "Kimbal",
  "Tapadia",
];

const MODULE_LIST = [
  "Workpermit",
  "Hoto",
  "Old-Incident",
  "VMS",
  "Gatepass",
  "MOC",
  "PCC",
  "PAC",
  "Capex Tracker",
  "Amenities",
  "Docuement-Center",
  "Asset-Dashboard",
  "CAN",
  "Footfall",
  "Appointment",
  "SMS",
  "Inspection",
  "All Modules",
  "Mail-Room",
  "Old-Workpermit",
];

const STATUS_LIST = [
  "Pending",
  "In Progress",
  "Completed",
  "On Hold",
  "On Next Day",
  "Cancelled",
  "BE Changes Needed",
  "Completed Previous Day Task",
  "In Progress Previous Day Task",
  "Server Changes Needed",
];

const DEPLOY_LIST = [
  "Tested In Prod",
  "Tested In Dev",
  "Test In Local",
  "Code Pushed In Prod",
  "Code Pushed In Dev",
  "Code Not Pushed",
  "Discussed",
  "Data-Entry",
];

function isDoneStatus(status) {
  return status === "Completed" || status === "Completed Previous Day Task";
}

function isInProgressStatus(status) {
  return status === "In Progress" || status === "In Progress Previous Day Task";
}

function isBlockedOrChangesStatus(status) {
  return (
    status === "On Hold" ||
    status === "BE Changes Needed" ||
    status === "Server Changes Needed"
  );
}

module.exports = {
  CLIENT_LIST,
  MODULE_LIST,
  STATUS_LIST,
  DEPLOY_LIST,
  isDoneStatus,
  isInProgressStatus,
  isBlockedOrChangesStatus,
};
