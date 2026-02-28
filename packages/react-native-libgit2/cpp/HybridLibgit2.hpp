#pragma once

#include <optional>
#include "HybridLibgit2Spec.hpp"
#include <libgit2/git2.h>
#include <string>
#include <vector>

namespace margelo::nitro::libgit2 {

struct StatusEntry {
    std::string filepath;
    int headStatus;
    int workdirStatus;
    int stageStatus;
};

struct CommitEntry {
    std::string oid;
    std::string message;
    std::string author;
    std::string email;
    std::string time;
};

struct BranchEntry {
    std::string name;
    bool isCurrent;
    bool isRemote;
};

class HybridLibgit2 : public HybridLibgit2Spec {
public:
    HybridLibgit2();
    ~HybridLibgit2();

    // Repository operations
    std::string init(const std::string& path, bool bare) override;
    std::string open(const std::string& path) override;
    std::string clone(const std::string& url, const std::string& localPath, const std::optional<std::string>& token) override;
    void close() override;
    
    // Repository info
    bool isRepository(const std::string& path) override;
    
    // Version
    std::string version() override;

    // Commit operations
    std::string commit(const std::string& message, const std::string& authorName, const std::string& authorEmail) override;

    // Status operations
    std::string status() override;

    // Stage operations
    std::string add(const std::string& filepath) override;
    std::string remove(const std::string& filepath) override;

    // Branch operations
    std::string branchCreate(const std::string& name, bool checkout) override;
    std::string branchDelete(const std::string& name) override;
    std::string branchList() override;
    std::string branchCurrent() override;

    // Checkout operations
    std::string checkoutRef(const std::string& ref, bool force) override;

    // Log operations
    std::string log(double depth, const std::optional<std::string>& ref) override;

    // Remote operations
    std::string fetch(const std::string& remote, const std::optional<std::string>& ref, const std::optional<std::string>& token) override;
    std::string push(const std::string& remote, const std::string& ref, const std::optional<std::string>& token) override;
    std::string pull(const std::string& remote, const std::string& ref, const std::optional<std::string>& token) override;
    std::string merge(const std::string& theirs, const std::string& authorName, const std::string& authorEmail) override;
    std::string listRemotes() override;
    std::string addRemote(const std::string& name, const std::string& url) override;
    std::string getConfig(const std::string& path) override;

    // Tag operations
    std::string tagCreate(const std::string& name, const std::string& message) override;
    std::string tagList() override;
    std::string tagDelete(const std::string& name) override;

    // Diff operations
    std::string diff(const std::string& commit1, const std::string& commit2) override;

    // Conflict operations
    std::string getConflictedFiles() override;
    std::string getConflictVersions(const std::string& filepath) override;
    std::string resolveConflict(const std::string& filepath, const std::string& content) override;
    std::string completeMerge(const std::string& message, const std::string& authorName, const std::string& authorEmail) override;

    // P2P server operations
    std::string listRefs() override;
    std::string packObjects(const std::vector<std::string>& wants, const std::vector<std::string>& haves) override;
    std::string indexPack(const std::string& packDataBase64) override;
    std::string updateRef(const std::string& ref, const std::string& oid) override;
    std::string readObject(const std::string& oid) override;

private:
    git_repository* _repo = nullptr;
    std::string _lastError;
    
    std::string getLastError();
    bool ensureRepoOpen(const std::string& path = "");
};

} // namespace margelo::nitro::libgit2
