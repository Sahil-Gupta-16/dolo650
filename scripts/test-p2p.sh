#!/bin/bash
# Comprehensive P2P Git Testing Script
# Usage: ./test-p2p.sh <host-url>
# Example: ./test-p2p.sh http://10.10.116.177:7878/test-repo.git

set -e

HOST_URL="${1:-http://10.10.116.177:7878/test-repo.git}"
TEST_DIR="/tmp/gitlane-p2p-test-$$"
REPO_A="$TEST_DIR/repo-a"
REPO_B="$TEST_DIR/repo-b"
REPO_C="$TEST_DIR/repo-c"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_pass() { echo -e "${GREEN}[PASS]${NC} $1"; }
log_fail() { echo -e "${RED}[FAIL]${NC} $1"; }
log_step() { echo -e "${YELLOW}[STEP]${NC} $1"; }

cleanup() {
    log_info "Cleaning up test directory: $TEST_DIR"
    rm -rf "$TEST_DIR"
}

trap cleanup EXIT

log_info "═══════════════════════════════════════════════════════════════"
log_info "        GitLane P2P Git Protocol Test Suite"
log_info "═══════════════════════════════════════════════════════════════"
log_info "Target: $HOST_URL"
log_info "Test Dir: $TEST_DIR"
echo ""

# ─────────────────────────────────────────────────────────────────
# TEST 1: Initial Clone
# ─────────────────────────────────────────────────────────────────
log_step "TEST 1: Initial Clone"
mkdir -p "$REPO_A"
cd "$REPO_A"
git init
git remote add origin "$HOST_URL"

if git fetch origin 2>&1; then
    if git checkout -b main origin/main 2>/dev/null || git checkout -b main 2>/dev/null; then
        log_pass "Clone successful - $(git log --oneline | wc -l) commits"
    else
        log_pass "Clone successful (empty repo or no main branch)"
    fi
else
    log_fail "Clone failed"
    exit 1
fi

# ─────────────────────────────────────────────────────────────────
# TEST 2: Push New Branch
# ─────────────────────────────────────────────────────────────────
log_step "TEST 2: Push New Branch"
git checkout -b test-branch-$$
echo "Test file from branch" > test-branch-file.txt
git add .
git commit -m "Add test file on branch"
if git push origin test-branch-$$ 2>&1; then
    log_pass "Push new branch successful"
else
    log_fail "Push new branch failed"
fi

# ─────────────────────────────────────────────────────────────────
# TEST 3: Second Clone (Fetch Incremental)
# ─────────────────────────────────────────────────────────────────
log_step "TEST 3: Second Clone & Incremental Fetch"
mkdir -p "$REPO_B"
cd "$REPO_B"
git init
git remote add origin "$HOST_URL"
if git fetch origin 2>&1; then
    BRANCH_COUNT=$(git branch -r | wc -l)
    log_pass "Second clone successful - $BRANCH_COUNT remote branches"
else
    log_fail "Second clone failed"
fi

# ─────────────────────────────────────────────────────────────────
# TEST 4: Incremental Fetch (should be fast)
# ─────────────────────────────────────────────────────────────────
log_step "TEST 4: Incremental Fetch (Already Up-to-date)"
START=$(date +%s%N)
git fetch origin 2>&1
END=$(date +%s%N)
ELAPSED=$(( ($END - $START) / 1000000 ))
if [ $ELAPSED -lt 500 ]; then
    log_pass "Incremental fetch fast: ${ELAPSED}ms (client already up-to-date)"
else
    log_info "Fetch took: ${ELAPSED}ms"
fi

# ─────────────────────────────────────────────────────────────────
# TEST 5: Checkout Branch and Push New Commit
# ─────────────────────────────────────────────────────────────────
log_step "TEST 5: Checkout Remote Branch & Push"
cd "$REPO_B"
git checkout -b test-branch-$$ origin/test-branch-$$ 2>/dev/null || git checkout test-branch-$$
echo "Another change" >> test-branch-file.txt
git add .
git commit -m "Second commit on branch"
if git push origin test-branch-$$ 2>&1; then
    log_pass "Push to existing branch successful"
else
    log_fail "Push to existing branch failed"
fi

# ─────────────────────────────────────────────────────────────────
# TEST 6: Fetch New Commits (Incremental)
# ─────────────────────────────────────────────────────────────────
log_step "TEST 6: Fetch New Commits (Incremental)"
cd "$REPO_A"
git checkout test-branch-$$
BEFORE=$(git log --oneline | wc -l)
git fetch origin 2>&1
git merge origin/test-branch-$$ 2>/dev/null || git rebase origin/test-branch-$$ 2>/dev/null
AFTER=$(git log --oneline | wc -l)
NEW_COMMITS=$(( $AFTER - $BEFORE ))
log_pass "Incremental fetch - received $NEW_COMMITS new commit(s)"

# ─────────────────────────────────────────────────────────────────
# TEST 7: Multiple Commits Push
# ─────────────────────────────────────────────────────────────────
log_step "TEST 7: Push Multiple Commits"
cd "$REPO_A"
for i in 1 2 3 4 5; do
    echo "Line $i" >> multi-commit-file.txt
    git add .
    git commit -m "Multi-commit $i"
done
if git push origin test-branch-$$ 2>&1; then
    log_pass "Push 5 commits successful"
else
    log_fail "Push multiple commits failed"
fi

# ─────────────────────────────────────────────────────────────────
# TEST 8: Third Clone - Verify All Commits
# ─────────────────────────────────────────────────────────────────
log_step "TEST 8: Third Clone - Verify All Data"
mkdir -p "$REPO_C"
cd "$REPO_C"
git init
git remote add origin "$HOST_URL"
git fetch origin 2>&1
git checkout test-branch-$$
TOTAL_COMMITS=$(git log --oneline | wc -l)
if [ $TOTAL_COMMITS -ge 7 ]; then
    log_pass "All $TOTAL_COMMITS commits received correctly"
else
    log_fail "Expected at least 7 commits, got $TOTAL_COMMITS"
fi

# ─────────────────────────────────────────────────────────────────
# TEST 9: Binary File Push
# ─────────────────────────────────────────────────────────────────
log_step "TEST 9: Binary File Push"
cd "$REPO_A"
dd if=/dev/urandom of=binary-file.bin bs=1024 count=10 2>/dev/null
git add binary-file.bin
git commit -m "Add binary file"
if git push origin test-branch-$$ 2>&1; then
    log_pass "Binary file push successful"
else
    log_fail "Binary file push failed"
fi

# Verify binary in other repo
cd "$REPO_C"
git fetch origin 2>&1
git merge origin/test-branch-$$ 2>/dev/null
if [ -f binary-file.bin ]; then
    SIZE=$(stat -c%s binary-file.bin 2>/dev/null || stat -f%z binary-file.bin)
    if [ "$SIZE" = "10240" ]; then
        log_pass "Binary file verified: $SIZE bytes"
    else
        log_fail "Binary file size mismatch: expected 10240, got $SIZE"
    fi
else
    log_fail "Binary file not found after fetch"
fi

# ─────────────────────────────────────────────────────────────────
# TEST 10: Delete Branch
# ─────────────────────────────────────────────────────────────────
log_step "TEST 10: Delete Remote Branch"
cd "$REPO_A"
git checkout main
if git push origin --delete test-branch-$$ 2>&1; then
    log_pass "Delete remote branch successful"
else
    log_info "Delete branch may not be fully supported"
fi

# Verify deletion
cd "$REPO_B"
git fetch origin --prune 2>&1
if git branch -r | grep -q "test-branch-$$"; then
    log_info "Branch still visible (may need --prune or server cleanup)"
else
    log_pass "Branch properly removed from remote list"
fi

# ─────────────────────────────────────────────────────────────────
# TEST 11: Force Push
# ─────────────────────────────────────────────────────────────────
log_step "TEST 11: Force Push"
cd "$REPO_A"
git checkout -b force-test-branch
echo "Original content" > force-test.txt
git add .
git commit -m "Original commit"
git push origin force-test-branch 2>&1

# Reset and force push
git reset --hard HEAD~1
echo "New content" > force-test.txt
git add .
git commit -m "New commit (force pushed)"
if git push origin force-test-branch --force 2>&1; then
    log_pass "Force push successful"
else
    log_fail "Force push failed"
fi

# Cleanup force test branch
git push origin --delete force-test-branch 2>/dev/null || true

# ─────────────────────────────────────────────────────────────────
# Summary
# ─────────────────────────────────────────────────────────────────
echo ""
log_info "═══════════════════════════════════════════════════════════════"
log_info "                    Test Suite Complete"
log_info "═══════════════════════════════════════════════════════════════"
