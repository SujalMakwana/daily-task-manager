const TASK_STATUS_LIST = [
  "Pending",
  "In Progress",
  "On Hold",
  "Completed",
  "Cancelled",
];

const PROJECT_STATUS_LIST = [
  "Planning",
  "Not Started",
  "In Progress",
  "On Hold",
  "Completed",
  "Cancelled",
];

const TASK_PRIORITY_LIST = ["LOW", "MEDIUM", "HIGH", "URGENT"];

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
  STATUS_LIST: TASK_STATUS_LIST,
  TASK_STATUS_LIST,
  PROJECT_STATUS_LIST,
  TASK_PRIORITY_LIST,
  isDoneStatus,
  isInProgressStatus,
  isBlockedOrChangesStatus,
};
