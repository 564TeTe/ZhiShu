package com.zhishu.approval.persistence;

final class ProjectApprovalPolicyChangeRow {
    private String requestHash;
    private String afterSnapshotJson;

    public String getRequestHash() { return requestHash; }
    public void setRequestHash(String requestHash) { this.requestHash = requestHash; }
    public String getAfterSnapshotJson() { return afterSnapshotJson; }
    public void setAfterSnapshotJson(String afterSnapshotJson) { this.afterSnapshotJson = afterSnapshotJson; }
}
