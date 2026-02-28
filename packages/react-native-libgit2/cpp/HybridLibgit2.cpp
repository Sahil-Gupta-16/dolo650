#include "HybridLibgit2.hpp"
#include <sstream>
#include <ctime>
#include <vector>
#include <cstring>
#include <cstdlib>
#include <iomanip>
#include <algorithm>
#include <cstdint>
#include <string>

namespace {
    // Base64 encoding/decoding helpers
    static const std::string base64_chars = 
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

    std::string base64_encode(const std::vector<uint8_t>& data) {
        std::string encoded;
        int i = 0;
        uint8_t char_array_3[3];
        uint8_t char_array_4[4];
        size_t in_len = data.size();
        size_t idx = 0;

        while (in_len--) {
            char_array_3[i++] = data[idx++];
            if (i == 3) {
                char_array_4[0] = (char_array_3[0] & 0xfc) >> 2;
                char_array_4[1] = ((char_array_3[0] & 0x03) << 4) + ((char_array_3[1] & 0xf0) >> 4);
                char_array_4[2] = ((char_array_3[1] & 0x0f) << 2) + ((char_array_3[2] & 0xc0) >> 6);
                char_array_4[3] = char_array_3[2] & 0x3f;
                for (i = 0; i < 4; i++)
                    encoded += base64_chars[char_array_4[i]];
                i = 0;
            }
        }

        if (i) {
            for (int j = i; j < 3; j++)
                char_array_3[j] = '\0';
            char_array_4[0] = (char_array_3[0] & 0xfc) >> 2;
            char_array_4[1] = ((char_array_3[0] & 0x03) << 4) + ((char_array_3[1] & 0xf0) >> 4);
            char_array_4[2] = ((char_array_3[1] & 0x0f) << 2) + ((char_array_3[2] & 0xc0) >> 6);
            for (int j = 0; j < (i + 1); j++)
                encoded += base64_chars[char_array_4[j]];
            while (i++ < 3)
                encoded += '=';
        }

        return encoded;
    }

    std::vector<uint8_t> base64_decode(const std::string& encoded) {
        std::vector<uint8_t> decoded;
        int in_len = encoded.size();
        int i = 0;
        int j = 0;
        int in_ = 0;
        uint8_t char_array_4[4], char_array_3[3];

        while (in_len-- && (encoded[in_] != '=') && 
               (isalnum(encoded[in_]) || encoded[in_] == '+' || encoded[in_] == '/')) {
            char_array_4[i++] = encoded[in_]; in_++;
            if (i == 4) {
                for (i = 0; i < 4; i++)
                    char_array_4[i] = base64_chars.find(char_array_4[i]);
                char_array_3[0] = (char_array_4[0] << 2) + ((char_array_4[1] & 0x30) >> 4);
                char_array_3[1] = ((char_array_4[1] & 0xf) << 4) + ((char_array_4[2] & 0x3c) >> 2);
                char_array_3[2] = ((char_array_4[2] & 0x3) << 6) + char_array_4[3];
                for (i = 0; i < 3; i++)
                    decoded.push_back(char_array_3[i]);
                i = 0;
            }
        }

        if (i) {
            for (j = 0; j < i; j++)
                char_array_4[j] = base64_chars.find(char_array_4[j]);
            char_array_3[0] = (char_array_4[0] << 2) + ((char_array_4[1] & 0x30) >> 4);
            char_array_3[1] = ((char_array_4[1] & 0xf) << 4) + ((char_array_4[2] & 0x3c) >> 2);
            for (j = 0; j < (i - 1); j++)
                decoded.push_back(char_array_3[j]);
        }

        return decoded;
    }
}

namespace margelo::nitro::libgit2 {

HybridLibgit2::HybridLibgit2() : HybridObject(TAG), HybridLibgit2Spec() {
    git_libgit2_init();
}

HybridLibgit2::~HybridLibgit2() {
    if (_repo) {
        git_repository_free(_repo);
        _repo = nullptr;
    }
    git_libgit2_shutdown();
}

std::string HybridLibgit2::getLastError() {
    const git_error* error = git_error_last();
    if (error) {
        return std::string(error->message);
    }
    return "Unknown error";
}

bool HybridLibgit2::ensureRepoOpen(const std::string& path) {
    if (_repo) return true;
    if (!path.empty()) {
        if (git_repository_open(&_repo, path.c_str()) == 0) {
            return true;
        }
    }
    return false;
}

std::string HybridLibgit2::init(const std::string& path, bool bare) {
    if (_repo) {
        git_repository_free(_repo);
        _repo = nullptr;
    }
    
    git_repository_init_options opts = GIT_REPOSITORY_INIT_OPTIONS_INIT;
    opts.flags = bare ? GIT_REPOSITORY_INIT_BARE : GIT_REPOSITORY_INIT_NO_REINIT;
    
    int result = git_repository_init_ext(&_repo, path.c_str(), &opts);
    if (result != 0) {
        return "Error: " + getLastError();
    }
    
    return path;
}

std::string HybridLibgit2::open(const std::string& path) {
    if (_repo) {
        git_repository_free(_repo);
        _repo = nullptr;
    }
    
    int result = git_repository_open(&_repo, path.c_str());
    if (result != 0) {
        return "Error: " + getLastError();
    }
    
    return path;
}

std::string HybridLibgit2::clone(const std::string& url, const std::string& localPath, const std::optional<std::string>& token) {
    if (_repo) {
        git_repository_free(_repo);
        _repo = nullptr;
    }
    
    std::string tokenCopy = (token.has_value() && !token->empty()) ? *token : "";

    git_clone_options opts = GIT_CLONE_OPTIONS_INIT;
    opts.fetch_opts.callbacks.certificate_check = [](git_cert* cert, int valid, const char* host, void* payload) -> int {
        return 1; // Accept all certificates
    };

    if (!tokenCopy.empty()) {
        opts.fetch_opts.callbacks.payload = (void*)tokenCopy.c_str();
        opts.fetch_opts.callbacks.credentials = [](git_credential** out, const char* url, const char* username_from_url, unsigned int allowed_types, void* payload) -> int {
            const char* token = static_cast<const char*>(payload);
            return git_credential_userpass_plaintext_new(out, "x-access-token", token);
        };
    }

    int result = git_clone(&_repo, url.c_str(), localPath.c_str(), &opts);
    if (result != 0) {
        return "Error: " + getLastError();
    }
    
    return localPath;
}

void HybridLibgit2::close() {
    if (_repo) {
        git_repository_free(_repo);
        _repo = nullptr;
    }
}

bool HybridLibgit2::isRepository(const std::string& path) {
    return git_repository_open_ext(nullptr, path.c_str(), GIT_REPOSITORY_OPEN_NO_SEARCH, nullptr) == 0;
}

std::string HybridLibgit2::version() {
    int major, minor, revision;
    git_libgit2_version(&major, &minor, &revision);
    
    std::ostringstream ss;
    ss << major << "." << minor << "." << revision;
    return ss.str();
}

std::string HybridLibgit2::commit(const std::string& message, const std::string& authorName, const std::string& authorEmail) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_index* index = nullptr;
    int result = git_repository_index(&index, _repo);
    if (result != 0) {
        return "Error: Failed to get index: " + getLastError();
    }

    git_oid tree_oid;
    result = git_index_write_tree(&tree_oid, index);
    if (result != 0) {
        git_index_free(index);
        return "Error: Failed to write tree: " + getLastError();
    }

    git_tree* tree = nullptr;
    result = git_tree_lookup(&tree, _repo, &tree_oid);
    if (result != 0) {
        git_index_free(index);
        return "Error: Failed to lookup tree: " + getLastError();
    }

    git_signature* author = nullptr;
    result = git_signature_new(&author, authorName.c_str(), authorEmail.c_str(), time(nullptr), 0);
    if (result != 0) {
        git_tree_free(tree);
        git_index_free(index);
        return "Error: Failed to create author signature: " + getLastError();
    }

    git_signature* committer = nullptr;
    result = git_signature_now(&committer, authorName.c_str(), authorEmail.c_str());
    if (result != 0) {
        git_signature_free(author);
        git_tree_free(tree);
        git_index_free(index);
        return "Error: Failed to create committer signature: " + getLastError();
    }

    git_commit* parent_commit = nullptr;
    git_oid parent_oid;
    const git_commit* parents[1] = {nullptr};
    size_t parent_count = 0;

    if (git_reference_name_to_id(&parent_oid, _repo, "HEAD") == 0) {
        if (git_commit_lookup(&parent_commit, _repo, &parent_oid) == 0) {
            parents[0] = parent_commit;
            parent_count = 1;
        }
    }

    git_oid commit_oid;
    result = git_commit_create(
        &commit_oid,
        _repo,
        "HEAD",
        author,
        committer,
        nullptr,
        message.c_str(),
        tree,
        parent_count,
        parents
    );

    if (parent_commit) {
        git_commit_free(parent_commit);
    }
    git_signature_free(author);
    git_signature_free(committer);
    git_tree_free(tree);
    git_index_free(index);

    if (result != 0) {
        return "Error: Failed to create commit: " + getLastError();
    }

    char oid_str[41];
    git_oid_tostr(oid_str, sizeof(oid_str), &commit_oid);
    return oid_str;
}

std::string HybridLibgit2::status() {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_status_options opts = GIT_STATUS_OPTIONS_INIT;
    opts.flags = GIT_STATUS_OPT_INCLUDE_UNTRACKED | GIT_STATUS_OPT_RECURSE_UNTRACKED_DIRS;

    git_status_list* status_list = nullptr;
    int result = git_status_list_new(&status_list, _repo, &opts);
    if (result != 0) {
        return "Error: Failed to get status: " + getLastError();
    }

    size_t count = git_status_list_entrycount(status_list);
    std::ostringstream ss;
    ss << "[";

    for (size_t i = 0; i < count; i++) {
        const git_status_entry* entry = git_status_byindex(status_list, i);
        if (!entry) continue;

        std::string statusStr = "unknown";
        git_status_t status = entry->status;
        
        if (status == GIT_STATUS_CURRENT) {
            statusStr = "unmodified";
        } else if (status & GIT_STATUS_WT_NEW) {
            statusStr = "new,untracked";
        } else if (status & GIT_STATUS_WT_MODIFIED) {
            statusStr = "modified";
        } else if (status & GIT_STATUS_WT_DELETED) {
            statusStr = "deleted";
        } else if (status & GIT_STATUS_INDEX_NEW) {
            statusStr = "added";
        } else if (status & GIT_STATUS_INDEX_MODIFIED) {
            statusStr = "modified,staged";
        } else if (status & GIT_STATUS_INDEX_DELETED) {
            statusStr = "deleted,staged";
        }

        const char* filepath = nullptr;
        if (entry->index_to_workdir && entry->index_to_workdir->new_file.path) {
            filepath = entry->index_to_workdir->new_file.path;
        } else if (entry->head_to_index && entry->head_to_index->new_file.path) {
            filepath = entry->head_to_index->new_file.path;
        }

        if (filepath) {
            if (i > 0) ss << ",";
            ss << "{\"filepath\":\"" << filepath << "\",\"status\":\"" << statusStr << "\"}";
        }
    }

    ss << "]";
    git_status_list_free(status_list);
    return ss.str();
}

std::string HybridLibgit2::add(const std::string& filepath) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_index* index = nullptr;
    int result = git_repository_index(&index, _repo);
    if (result != 0) {
        return "Error: Failed to get index: " + getLastError();
    }

    // Handle "-A" or "." to add all files
    if (filepath == "-A" || filepath == ".") {
        git_strarray paths = {0};
        result = git_index_add_all(index, &paths, GIT_INDEX_ADD_DEFAULT, nullptr, nullptr);
        if (result != 0) {
            git_index_free(index);
            return "Error: Failed to add all files: " + getLastError();
        }
    } else {
        result = git_index_add_bypath(index, filepath.c_str());
        if (result != 0) {
            git_index_free(index);
            return "Error: Failed to add file: " + getLastError();
        }
    }

    result = git_index_write(index);
    git_index_free(index);

    if (result != 0) {
        return "Error: Failed to write index: " + getLastError();
    }

    return filepath;
}

std::string HybridLibgit2::remove(const std::string& filepath) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_index* index = nullptr;
    int result = git_repository_index(&index, _repo);
    if (result != 0) {
        return "Error: Failed to get index: " + getLastError();
    }

    result = git_index_remove(index, filepath.c_str(), 0);
    if (result != 0) {
        git_index_free(index);
        return "Error: Failed to remove file from index: " + getLastError();
    }

    result = git_index_write(index);
    git_index_free(index);

    if (result != 0) {
        return "Error: Failed to write index: " + getLastError();
    }

    return filepath;
}

std::string HybridLibgit2::branchCreate(const std::string& name, bool checkout) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_reference* ref = nullptr;
    git_oid oid;
    
    if (git_reference_name_to_id(&oid, _repo, "HEAD") != 0) {
        return "Error: Failed to get HEAD commit: " + getLastError();
    }

    int result = git_branch_create(&ref, _repo, name.c_str(), nullptr, 0);
    if (result != 0) {
        return "Error: Failed to create branch: " + getLastError();
    }

    std::string branchName = name;
    git_reference_free(ref);

    if (checkout) {
        git_reference* branchRef = nullptr;
        if (git_branch_lookup(&branchRef, _repo, name.c_str(), GIT_BRANCH_LOCAL) == 0) {
            git_object* commitObj = nullptr;
            if (git_reference_peel(&commitObj, (git_reference*)branchRef, GIT_OBJECT_COMMIT) == 0) {
                git_checkout_options opts = GIT_CHECKOUT_OPTIONS_INIT;
                opts.checkout_strategy = GIT_CHECKOUT_SAFE;
                
                git_checkout_tree(_repo, commitObj, &opts);
                git_object_free(commitObj);
                
                git_reference* headRef = nullptr;
                if (git_reference_lookup(&headRef, _repo, "HEAD") == 0) {
                    git_reference* newHeadRef = nullptr;
                    git_reference_symbolic_set_target(&newHeadRef, headRef, ("refs/heads/" + name).c_str(), nullptr);
                    if (newHeadRef) git_reference_free(newHeadRef);
                    git_reference_free(headRef);
                }
            }
            git_reference_free(branchRef);
        }
    }

    return branchName;
}

std::string HybridLibgit2::branchDelete(const std::string& name) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_reference* branchRef = nullptr;
    int result = git_branch_lookup(&branchRef, _repo, name.c_str(), GIT_BRANCH_LOCAL);
    if (result != 0) {
        return "Error: Branch not found: " + getLastError();
    }

    result = git_branch_delete(branchRef);
    git_reference_free(branchRef);

    if (result != 0) {
        return "Error: Failed to delete branch: " + getLastError();
    }

    return name;
}

std::string HybridLibgit2::branchList() {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_branch_iterator* iter = nullptr;
    int result = git_branch_iterator_new(&iter, _repo, GIT_BRANCH_ALL);
    if (result != 0) {
        return "Error: Failed to iterate branches: " + getLastError();
    }

    git_reference* ref = nullptr;
    git_branch_t type;
    std::ostringstream ss;
    ss << "[";

    bool first = true;
    while (git_branch_next(&ref, &type, iter) == 0) {
        const char* name_out = nullptr;
        git_branch_name(&name_out, ref);
        
        if (name_out) {
            if (!first) ss << ",";
            ss << "{\"name\":\"" << name_out << "\",\"isRemote\":" << (type == GIT_BRANCH_REMOTE ? "true" : "false") << "}";
            first = false;
        }
        git_reference_free(ref);
    }
    ss << "]";

    git_branch_iterator_free(iter);
    return ss.str();
}

std::string HybridLibgit2::branchCurrent() {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_reference* head_ref = nullptr;
    int result = git_reference_lookup(&head_ref, _repo, "HEAD");
    if (result != 0) {
        return "";
    }

    const char* symbolic = git_reference_symbolic_target(head_ref);
    if (symbolic) {
        std::string resultStr(symbolic);
        git_reference_free(head_ref);
        size_t pos = resultStr.rfind("/");
        if (pos != std::string::npos) {
            return resultStr.substr(pos + 1);
        }
        return resultStr;
    }

    const char* name_out = nullptr;
    git_branch_name(&name_out, head_ref);
    std::string branchName = name_out ? name_out : "";
    git_reference_free(head_ref);

    return branchName;
}

std::string HybridLibgit2::checkoutRef(const std::string& ref, bool force) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_reference* reference = nullptr;
    int result = git_reference_lookup(&reference, _repo, ref.c_str());
    if (result != 0) {
        return "Error: Reference not found: " + getLastError();
    }

    git_object* commit = nullptr;
    result = git_reference_peel(&commit, reference, GIT_OBJECT_COMMIT);
    git_reference_free(reference);

    if (result != 0) {
        return "Error: Failed to peel reference: " + getLastError();
    }

    git_checkout_options opts = GIT_CHECKOUT_OPTIONS_INIT;
    opts.checkout_strategy = force ? GIT_CHECKOUT_FORCE : GIT_CHECKOUT_SAFE;

    result = git_checkout_tree(_repo, commit, &opts);
    git_object_free(commit);

    if (result != 0) {
        return "Error: Failed to checkout: " + getLastError();
    }

    git_reference* headRef = nullptr;
    if (git_reference_lookup(&headRef, _repo, "HEAD") == 0) {
        git_reference* newHeadRef = nullptr;
        git_reference_symbolic_set_target(&newHeadRef, headRef, ("refs/heads/" + ref).c_str(), nullptr);
        if (newHeadRef) git_reference_free(newHeadRef);
        git_reference_free(headRef);
    }

    return ref;
}

std::string HybridLibgit2::log(double depth, const std::optional<std::string>& ref) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_revwalk* walker = nullptr;
    if (git_revwalk_new(&walker, _repo) != 0) {
        return "Error: Failed to create revwalk: " + getLastError();
    }

    // Sort by time
    git_revwalk_sorting(walker, GIT_SORT_TIME);

    // Push starting point
    if (ref.has_value() && !ref->empty()) {
        git_object* obj = nullptr;
        if (git_revparse_single(&obj, _repo, ref->c_str()) == 0) {
            if (git_revwalk_push(walker, git_object_id(obj)) != 0) {
                git_object_free(obj);
                git_revwalk_free(walker);
                return "Error: Failed to push ref to revwalk: " + getLastError();
            }
            git_object_free(obj);
        } else {
            git_revwalk_free(walker);
            return "Error: Failed to parse ref: " + getLastError();
        }
    } else {
        // Push HEAD
        if (git_revwalk_push_head(walker) != 0) {
            git_revwalk_free(walker);
            // If there's no HEAD (e.g. empty repo), return empty array instead of error
            return "[]";
        }
    }

    std::ostringstream json;
    json << "[";

    git_oid oid;
    int count = 0;
    bool first = true;

    while (git_revwalk_next(&oid, walker) == 0) {
        if (depth > 0 && count >= depth) {
            break;
        }

        git_commit* commit = nullptr;
        if (git_commit_lookup(&commit, _repo, &oid) == 0) {
            if (!first) {
                json << ",";
            }
            first = false;

            char oid_str[GIT_OID_HEXSZ + 1];
            git_oid_tostr(oid_str, sizeof(oid_str), &oid);

            const git_signature* author = git_commit_author(commit);
            const git_signature* committer = git_commit_committer(commit);
            const char* message = git_commit_message(commit);
            const char* message_clean = message ? message : "";
            
            // Basic JSON escaping for message and names
            auto escape_json = [](const std::string& input) -> std::string {
                std::string output;
                for (unsigned char c : input) {
                    if (c == '"') output += "\\\"";
                    else if (c == '\\') output += "\\\\";
                    else if (c == '\b') output += "\\b";
                    else if (c == '\f') output += "\\f";
                    else if (c == '\n') output += "\\n";
                    else if (c == '\r') output += "\\r";
                    else if (c == '\t') output += "\\t";
                    else if (c <= 0x1f) {
                        char buf[8];
                        snprintf(buf, sizeof(buf), "\\u%04x", c);
                        output += buf;
                    } else {
                        output += c;
                    }
                }
                return output;
            };

            std::string msg_str(message_clean);
            if (!msg_str.empty() && msg_str.back() == '\n') {
                msg_str.pop_back();
            }
            std::string escaped_msg = escape_json(msg_str);

            // Get parent OIDs
            unsigned int parent_count = git_commit_parentcount(commit);
            std::string parents_json = "[";
            for (unsigned int p = 0; p < parent_count; p++) {
                const git_oid* parent_oid = git_commit_parent_id(commit, p);
                if (parent_oid) {
                    char p_oid_str[GIT_OID_HEXSZ + 1];
                    git_oid_tostr(p_oid_str, sizeof(p_oid_str), parent_oid);
                    if (p > 0) parents_json += ",";
                    parents_json += "\"" + std::string(p_oid_str) + "\"";
                }
            }
            parents_json += "]";

            // Generate tree OID
            const git_oid* tree_oid = git_commit_tree_id(commit);
            char t_oid_str[GIT_OID_HEXSZ + 1];
            if (tree_oid) {
                git_oid_tostr(t_oid_str, sizeof(t_oid_str), tree_oid);
            } else {
                t_oid_str[0] = '\0';
            }

            json << "{";
            json << "\"oid\":\"" << oid_str << "\",";
            json << "\"commit\":{";
            json << "\"message\":\"" << escaped_msg << "\",";
            json << "\"tree\":\"" << t_oid_str << "\",";
            json << "\"parent\":" << parents_json << ",";
            
            if (author) {
                json << "\"author\":{";
                json << "\"name\":\"" << escape_json(author->name ? author->name : "") << "\",";
                json << "\"email\":\"" << escape_json(author->email ? author->email : "") << "\",";
                json << "\"timestamp\":" << author->when.time;
                json << "}";
            }
            
            if (committer) {
                if (author) json << ",";
                json << "\"committer\":{";
                json << "\"name\":\"" << escape_json(committer->name ? committer->name : "") << "\",";
                json << "\"email\":\"" << escape_json(committer->email ? committer->email : "") << "\",";
                json << "\"timestamp\":" << committer->when.time;
                json << "}";
            }
            
            json << "}}";

            git_commit_free(commit);
            count++;
        }
    }

    git_revwalk_free(walker);
    
    json << "]";
    return json.str();
}

std::string HybridLibgit2::fetch(const std::string& remote, const std::optional<std::string>& ref, const std::optional<std::string>& token) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_remote* remoteObj = nullptr;
    int result = git_remote_lookup(&remoteObj, _repo, remote.c_str());
    if (result != 0) {
        return "Error: Remote not found: " + getLastError();
    }

    std::string tokenCopy = (token.has_value() && !token->empty()) ? *token : "";

    git_fetch_options opts = GIT_FETCH_OPTIONS_INIT;
    opts.callbacks.certificate_check = [](git_cert* cert, int valid, const char* host, void* payload) -> int {
        return 1; // Accept all certificates
    };

    if (!tokenCopy.empty()) {
        opts.callbacks.payload = (void*)tokenCopy.c_str();
        opts.callbacks.credentials = [](git_credential** out, const char* url, const char* username_from_url, unsigned int allowed_types, void* payload) -> int {
            const char* tok = static_cast<const char*>(payload);
            return git_credential_userpass_plaintext_new(out, "x-access-token", tok);
        };
    }

    // If a specific ref is provided, fetch only that ref
    git_strarray refspecs = {0};
    char* refspec_ptr = nullptr;
    if (ref.has_value() && !ref->empty()) {
        std::string refspecStr = "+refs/heads/" + *ref + ":refs/remotes/" + remote + "/" + *ref;
        refspec_ptr = (char*)malloc(refspecStr.size() + 1);
        if (refspec_ptr) {
            strcpy(refspec_ptr, refspecStr.c_str());
            refspecs.count = 1;
            refspecs.strings = &refspec_ptr;
        }
    }

    result = git_remote_fetch(remoteObj, ref.has_value() && !ref->empty() && refspec_ptr ? &refspecs : nullptr, &opts, nullptr);
    
    if (refspec_ptr) {
        free(refspec_ptr);
    }
    git_remote_free(remoteObj);

    if (result != 0) {
        return "Error: Failed to fetch: " + getLastError();
    }

    return remote;
}

std::string HybridLibgit2::push(const std::string& remote, const std::string& ref, const std::optional<std::string>& token) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_remote* remoteObj = nullptr;
    int result = git_remote_lookup(&remoteObj, _repo, remote.c_str());
    if (result != 0) {
        return "Error: Remote not found: " + getLastError();
    }

    std::string tokenCopy = (token.has_value() && !token->empty()) ? *token : "";

    git_push_options opts = GIT_PUSH_OPTIONS_INIT;
    opts.callbacks.certificate_check = [](git_cert* cert, int valid, const char* host, void* payload) -> int {
        return 1; // Accept all certificates
    };

    if (!tokenCopy.empty()) {
        opts.callbacks.payload = (void*)tokenCopy.c_str();
        opts.callbacks.credentials = [](git_credential** out, const char* url, const char* username_from_url, unsigned int allowed_types, void* payload) -> int {
            const char* tok = static_cast<const char*>(payload);
            return git_credential_userpass_plaintext_new(out, "x-access-token", tok);
        };
    }

    // Build a proper refspec: "+refs/heads/<branch>:refs/heads/<branch>" (force push)
    std::string branchName = ref;
    if (branchName.empty()) {
        branchName = "master";
    }
    // If the caller already passed a full refspec (contains ':'), use it as-is with force prefix
    std::string refspec;
    if (branchName.find(':') != std::string::npos) {
        // Already has mapping - add force prefix if not present
        refspec = branchName[0] == '+' ? branchName : "+" + branchName;
    } else if (branchName.rfind("refs/", 0) == 0) {
        // Already a full ref path without mapping — map it to itself with force
        refspec = "+" + branchName + ":" + branchName;
    } else {
        refspec = "+refs/heads/" + branchName + ":refs/heads/" + branchName;
    }
    const char* refspecs[] = { refspec.c_str() };
    git_strarray refsArray = { (char**)refspecs, 1 };

    result = git_remote_push(remoteObj, &refsArray, &opts);
    git_remote_free(remoteObj);

    if (result != 0) {
        return "Error: Failed to push: " + getLastError();
    }

    return remote;
}

std::string HybridLibgit2::pull(const std::string& remote, const std::string& ref, const std::optional<std::string>& token) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_remote* remoteObj = nullptr;
    int result = git_remote_lookup(&remoteObj, _repo, remote.c_str());
    if (result != 0) {
        return "Error: Remote not found: " + getLastError();
    }

    std::string tokenCopy = (token.has_value() && !token->empty()) ? *token : "";

    git_fetch_options fetchOpts = GIT_FETCH_OPTIONS_INIT;
    fetchOpts.callbacks.certificate_check = [](git_cert* cert, int valid, const char* host, void* payload) -> int {
        return 1; // Accept all certificates
    };

    if (!tokenCopy.empty()) {
        fetchOpts.callbacks.payload = (void*)tokenCopy.c_str();
        fetchOpts.callbacks.credentials = [](git_credential** out, const char* url, const char* username_from_url, unsigned int allowed_types, void* payload) -> int {
            const char* tok = static_cast<const char*>(payload);
            return git_credential_userpass_plaintext_new(out, "x-access-token", tok);
        };
    }

    result = git_remote_fetch(remoteObj, nullptr, &fetchOpts, nullptr);
    if (result != 0) {
        git_remote_free(remoteObj);
        return "Error: Failed to fetch: " + getLastError();
    }
    git_remote_free(remoteObj);

    // Check for uncommitted changes before merge
    git_status_options statusOpts = GIT_STATUS_OPTIONS_INIT;
    statusOpts.show = GIT_STATUS_SHOW_INDEX_AND_WORKDIR;
    statusOpts.flags = GIT_STATUS_OPT_INCLUDE_UNTRACKED | GIT_STATUS_OPT_RENAMES_HEAD_TO_INDEX | GIT_STATUS_OPT_SORT_CASE_SENSITIVELY;
    
    git_status_list* statusList = nullptr;
    
    if (git_status_list_new(&statusList, _repo, &statusOpts) == 0) {
        size_t entryCount = git_status_list_entrycount(statusList);
        bool hasUncommittedChanges = false;
        std::string firstModifiedFile;
        
        for (size_t i = 0; i < entryCount; i++) {
            const git_status_entry* entry = git_status_byindex(statusList, i);
            if (entry->status != GIT_STATUS_CURRENT && entry->status != 0) {
                hasUncommittedChanges = true;
                // Get the file path for the error message
                if (entry->index_to_workdir && entry->index_to_workdir->new_file.path) {
                    firstModifiedFile = entry->index_to_workdir->new_file.path;
                } else if (entry->head_to_index && entry->head_to_index->new_file.path) {
                    firstModifiedFile = entry->head_to_index->new_file.path;
                }
                break;
            }
        }
        
        git_status_list_free(statusList);
        
        if (hasUncommittedChanges) {
            std::string errorMsg = "Error: You have uncommitted changes";
            if (!firstModifiedFile.empty()) {
                errorMsg += " (" + firstModifiedFile + ")";
            }
            errorMsg += ". Please commit or discard your changes before pulling.";
            return errorMsg;
        }
    }

    git_merge_analysis_t analysis;
    git_merge_preference_t preference;
    
    git_reference* remoteRef = nullptr;
    std::string remoteRefName;
    
    // Try the provided ref first, then "main", then "master"
    std::vector<std::string> refsToTry;
    if (!ref.empty()) {
        refsToTry.push_back("refs/remotes/" + remote + "/" + ref);
    }
    refsToTry.push_back("refs/remotes/" + remote + "/main");
    refsToTry.push_back("refs/remotes/" + remote + "/master");
    
    for (const auto& refName : refsToTry) {
        if (git_reference_lookup(&remoteRef, _repo, refName.c_str()) == 0) {
            remoteRefName = refName;
            break;
        }
    }
    
    if (!remoteRef) {
        return "Error: Could not find remote reference for merge";
    }

    git_annotated_commit* annotated = nullptr;
    result = git_annotated_commit_from_ref(&annotated, _repo, remoteRef);
    git_reference_free(remoteRef);

    if (result != 0) {
        return "Error: Failed to create annotated commit: " + getLastError();
    }

    const git_annotated_commit* annotatedConst = annotated;
    result = git_merge_analysis(&analysis, &preference, _repo, &annotatedConst, 1);
    if (result != 0) {
        git_annotated_commit_free(annotated);
        return "Error: Failed to analyze merge: " + getLastError();
    }

    if (analysis & GIT_MERGE_ANALYSIS_UP_TO_DATE) {
        git_annotated_commit_free(annotated);
        return "Already up to date";
    }

    if (analysis & GIT_MERGE_ANALYSIS_FASTFORWARD) {
        // Perform the fast-forward by advancing HEAD to the remote commit
        const git_oid* ff_oid = git_annotated_commit_id(annotated);
        git_annotated_commit_free(annotated);

        if (!ff_oid) {
            return "Error: Failed to get fast-forward target OID";
        }

        // Check out the target tree
        git_object* ff_obj = nullptr;
        if (git_object_lookup(&ff_obj, _repo, ff_oid, GIT_OBJECT_COMMIT) != 0) {
            return "Error: Failed to lookup fast-forward commit: " + getLastError();
        }

        git_checkout_options checkoutOpts = GIT_CHECKOUT_OPTIONS_INIT;
        checkoutOpts.checkout_strategy = GIT_CHECKOUT_SAFE;
        result = git_checkout_tree(_repo, ff_obj, &checkoutOpts);
        git_object_free(ff_obj);

        if (result != 0) {
            return "Error: Failed to checkout fast-forward tree: " + getLastError();
        }

        // Advance the current branch ref to the new OID
        git_reference* head_ref = nullptr;
        if (git_repository_head(&head_ref, _repo) == 0) {
            const char* branch_ref_name = git_reference_name(head_ref);
            git_reference* new_ref = nullptr;
            git_reference_set_target(&new_ref, head_ref, ff_oid, "pull: Fast-forward");
            if (new_ref) git_reference_free(new_ref);
            git_reference_free(head_ref);
        }

        return "Pull completed (fast-forward)";
    }

    if (analysis & GIT_MERGE_ANALYSIS_NORMAL) {
        git_merge_options mergeOpts = GIT_MERGE_OPTIONS_INIT;
        git_checkout_options checkoutOpts = GIT_CHECKOUT_OPTIONS_INIT;
        checkoutOpts.checkout_strategy = GIT_CHECKOUT_SAFE | GIT_CHECKOUT_ALLOW_CONFLICTS;

        result = git_merge(_repo, &annotatedConst, 1, &mergeOpts, &checkoutOpts);
        git_annotated_commit_free(annotated);

        if (result != 0) {
            return "Error: Merge failed: " + getLastError();
        }

        git_index* index = nullptr;
        if (git_repository_index(&index, _repo) == 0) {
            if (git_index_has_conflicts(index)) {
                git_index_free(index);
                return "CONFLICTS_DETECTED";
            }
            git_index_free(index);
        }
    }

    git_annotated_commit_free(annotated);

    return "Pull completed";
}

std::string HybridLibgit2::merge(const std::string& theirs, const std::string& authorName, const std::string& authorEmail) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_reference* ref = nullptr;
    int result = git_reference_lookup(&ref, _repo, ("refs/heads/" + theirs).c_str());
    if (result != 0) {
        result = git_reference_lookup(&ref, _repo, theirs.c_str());
        if (result != 0) {
            return "Error: Branch not found: " + getLastError();
        }
    }

    git_annotated_commit* annotated = nullptr;
    result = git_annotated_commit_from_ref(&annotated, _repo, ref);
    git_reference_free(ref);

    if (result != 0) {
        return "Error: Failed to create annotated commit: " + getLastError();
    }

    git_merge_analysis_t analysis;
    git_merge_preference_t preference;
    
    const git_annotated_commit* annotatedConst = annotated;
    result = git_merge_analysis(&analysis, &preference, _repo, &annotatedConst, 1);
    if (result != 0) {
        git_annotated_commit_free(annotated);
        return "Error: Failed to analyze merge: " + getLastError();
    }

    if (analysis & GIT_MERGE_ANALYSIS_UP_TO_DATE) {
        git_annotated_commit_free(annotated);
        return "Already up to date";
    }

    if (analysis & GIT_MERGE_ANALYSIS_FASTFORWARD) {
        const git_oid* oid = git_annotated_commit_id(annotated);
        if (oid) {
            git_reference* headRef = nullptr;
            if (git_reference_lookup(&headRef, _repo, "HEAD") == 0) {
                git_reference* newRef = nullptr;
                char oid_str[41];
                git_oid_tostr(oid_str, sizeof(oid_str), oid);
                git_oid targetOid;
                git_oid_fromstrn(&targetOid, oid_str, 40);
                git_reference_create(&newRef, _repo, "HEAD", &targetOid, 0, nullptr);
                if (newRef) git_reference_free(newRef);
                git_reference_free(headRef);
            }
        }
        git_annotated_commit_free(annotated);
        return "Fast-forward completed";
    }

    if (analysis & GIT_MERGE_ANALYSIS_NORMAL) {
        git_merge_options mergeOpts = GIT_MERGE_OPTIONS_INIT;
        git_checkout_options checkoutOpts = GIT_CHECKOUT_OPTIONS_INIT;
        checkoutOpts.checkout_strategy = GIT_CHECKOUT_SAFE | GIT_CHECKOUT_ALLOW_CONFLICTS;

        result = git_merge(_repo, &annotatedConst, 1, &mergeOpts, &checkoutOpts);
        git_annotated_commit_free(annotated);

        if (result != 0) {
            return "Error: Merge failed: " + getLastError();
        }

        git_index* index = nullptr;
        if (git_repository_index(&index, _repo) == 0) {
            if (git_index_has_conflicts(index)) {
                git_index_free(index);
                return "CONFLICTS_DETECTED";
            }
            git_index_free(index);
        }

        return "Merge completed";
    }

    git_annotated_commit_free(annotated);
    return "Nothing to merge";
}

std::string HybridLibgit2::tagCreate(const std::string& name, const std::string& message) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_oid oid;
    int result = git_reference_name_to_id(&oid, _repo, "HEAD");
    if (result != 0) {
        return "Error: Failed to get HEAD: " + getLastError();
    }

    if (!message.empty()) {
        git_signature* sig = nullptr;
        result = git_signature_now(&sig, "GitLane", "gitlane@example.com");
        if (result != 0) {
            return "Error: Failed to create signature: " + getLastError();
        }

        git_oid tag_oid;
        result = git_tag_create(&tag_oid, _repo, name.c_str(), nullptr, sig, message.c_str(), 0);
        git_signature_free(sig);

        if (result != 0) {
            return "Error: Failed to create annotated tag: " + getLastError();
        }

        char oid_str[41];
        git_oid_tostr(oid_str, sizeof(oid_str), &tag_oid);
        return oid_str;
    } else {
        result = git_tag_create_lightweight(&oid, _repo, name.c_str(), nullptr, 0);
        if (result != 0) {
            return "Error: Failed to create lightweight tag: " + getLastError();
        }

        char oid_str[41];
        git_oid_tostr(oid_str, sizeof(oid_str), &oid);
        return oid_str;
    }
}

std::string HybridLibgit2::tagList() {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_strarray tagList;
    int result = git_tag_list(&tagList, _repo);
    if (result != 0) {
        return "Error: Failed to list tags: " + getLastError();
    }

    std::ostringstream ss;
    ss << "[";
    for (size_t i = 0; i < tagList.count; i++) {
        if (i > 0) ss << ",";
        
        const char* tagName = tagList.strings[i];
        git_tag* tagObj = nullptr;
        bool isAnnotated = false;
        
        git_oid oid;
        if (git_oid_fromstrn(&oid, tagName + 10, 40) == 0) {
            if (git_tag_lookup(&tagObj, _repo, &oid) == 0) {
                isAnnotated = true;
                git_tag_free(tagObj);
            }
        }
        
        ss << "{\"name\":\"" << tagName << "\",\"isAnnotated\":" << (isAnnotated ? "true" : "false") << "}";
    }
    ss << "]";

    git_strarray_free(&tagList);
    return ss.str();
}

std::string HybridLibgit2::tagDelete(const std::string& name) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    int result = git_tag_delete(_repo, name.c_str());
    if (result != 0) {
        return "Error: Failed to delete tag: " + getLastError();
    }

    return name;
}

std::string HybridLibgit2::diff(const std::string& commit1, const std::string& commit2) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_diff* diff = nullptr;
    git_tree* tree1 = nullptr;
    git_tree* tree2 = nullptr;
    int result = 0;

    if (!commit1.empty()) {
        git_oid oid1;
        if (git_reference_name_to_id(&oid1, _repo, commit1.c_str()) == 0) {
            git_commit* c1 = nullptr;
            if (git_commit_lookup(&c1, _repo, &oid1) == 0) {
                git_commit_tree(&tree1, c1);
                git_commit_free(c1);
            }
        } else if (git_oid_fromstrn(&oid1, commit1.c_str(), commit1.size()) == 0) {
            git_commit* c1 = nullptr;
            if (git_commit_lookup(&c1, _repo, &oid1) == 0) {
                git_commit_tree(&tree1, c1);
                git_commit_free(c1);
            }
        }
    }

    if (!commit2.empty()) {
        git_oid oid2;
        if (git_reference_name_to_id(&oid2, _repo, commit2.c_str()) == 0) {
            git_commit* c2 = nullptr;
            if (git_commit_lookup(&c2, _repo, &oid2) == 0) {
                git_commit_tree(&tree2, c2);
                git_commit_free(c2);
            }
        } else if (git_oid_fromstrn(&oid2, commit2.c_str(), commit2.size()) == 0) {
            git_commit* c2 = nullptr;
            if (git_commit_lookup(&c2, _repo, &oid2) == 0) {
                git_commit_tree(&tree2, c2);
                git_commit_free(c2);
            }
        }
    }

    if (tree1 && tree2) {
        result = git_diff_tree_to_tree(&diff, _repo, tree1, tree2, nullptr);
    } else if (tree1) {
        git_diff_options opts = GIT_DIFF_OPTIONS_INIT;
        opts.flags = GIT_DIFF_INCLUDE_UNTRACKED;
        result = git_diff_tree_to_workdir(&diff, _repo, tree1, &opts);
    } else if (tree2) {
        result = git_diff_tree_to_workdir(&diff, _repo, tree2, nullptr);
    } else {
        git_diff_options opts = GIT_DIFF_OPTIONS_INIT;
        opts.flags = GIT_DIFF_INCLUDE_UNTRACKED;
        result = git_diff_index_to_workdir(&diff, _repo, nullptr, &opts);
    }

    if (tree1) git_tree_free(tree1);
    if (tree2) git_tree_free(tree2);

    if (result != 0) {
        return "Error: Failed to generate diff: " + getLastError();
    }

    if (!diff) {
        return "";
    }

    git_buf buf = {0};
    result = git_diff_to_buf(&buf, diff, GIT_DIFF_FORMAT_PATCH);
    git_diff_free(diff);

    if (result != 0) {
        return "Error: Failed to format diff: " + getLastError();
    }

    std::string diffStr(buf.ptr, buf.size);
    git_buf_dispose(&buf);
    
    return diffStr;
}

std::string HybridLibgit2::getConflictedFiles() {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_index* index = nullptr;
    int result = git_repository_index(&index, _repo);
    if (result != 0) {
        return "Error: Failed to get index: " + getLastError();
    }

    if (!git_index_has_conflicts(index)) {
        git_index_free(index);
        return "[]";
    }

    git_index_conflict_iterator* iterator = nullptr;
    result = git_index_conflict_iterator_new(&iterator, index);
    if (result != 0) {
        git_index_free(index);
        return "Error: Failed to create conflict iterator: " + getLastError();
    }

    std::ostringstream ss;
    ss << "[";
    bool first = true;

    const git_index_entry* ancestor = nullptr;
    const git_index_entry* ours = nullptr;
    const git_index_entry* theirs = nullptr;

    while ((result = git_index_conflict_next(&ancestor, &ours, &theirs, iterator)) == 0) {
        const char* path = nullptr;
        if (ours) path = ours->path;
        else if (theirs) path = theirs->path;
        else if (ancestor) path = ancestor->path;

        if (path) {
            if (!first) ss << ",";
            first = false;
            ss << "\"" << path << "\"";
        }
    }

    git_index_conflict_iterator_free(iterator);
    git_index_free(index);

    ss << "]";
    return ss.str();
}

std::string HybridLibgit2::getConflictVersions(const std::string& filepath) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_index* index = nullptr;
    int result = git_repository_index(&index, _repo);
    if (result != 0) {
        return "Error: Failed to get index: " + getLastError();
    }

    const git_index_entry* ancestor = nullptr;
    const git_index_entry* ours = nullptr;
    const git_index_entry* theirs = nullptr;

    result = git_index_conflict_get(&ancestor, &ours, &theirs, index, filepath.c_str());
    if (result != 0) {
        git_index_free(index);
        return "Error: File not found in conflicts: " + getLastError();
    }

    std::ostringstream ss;
    ss << "{";

    auto writeBlobContent = [&](const git_index_entry* entry, const char* key) {
        ss << "\"" << key << "\":\"";
        if (entry) {
            git_blob* blob = nullptr;
            if (git_blob_lookup(&blob, _repo, &entry->id) == 0) {
                const char* content = (const char*)git_blob_rawcontent(blob);
                size_t size = git_blob_rawsize(blob);
                std::string contentStr(content, size);
                size_t pos = 0;
                while ((pos = contentStr.find("\\", pos)) != std::string::npos) {
                    contentStr.replace(pos, 1, "\\\\");
                    pos += 2;
                }
                pos = 0;
                while ((pos = contentStr.find("\"", pos)) != std::string::npos) {
                    contentStr.replace(pos, 1, "\\\"");
                    pos += 2;
                }
                pos = 0;
                while ((pos = contentStr.find("\n", pos)) != std::string::npos) {
                    contentStr.replace(pos, 1, "\\n");
                    pos += 2;
                }
                ss << contentStr;
                git_blob_free(blob);
            }
        }
        ss << "\"";
    };

    writeBlobContent(ours, "ours");
    ss << ",";
    writeBlobContent(theirs, "theirs");
    ss << ",";
    writeBlobContent(ancestor, "base");

    ss << "}";
    git_index_free(index);
    return ss.str();
}

std::string HybridLibgit2::resolveConflict(const std::string& filepath, const std::string& content) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    // Get the repository working directory to build absolute path
    const char* repoPath = git_repository_workdir(_repo);
    if (!repoPath) {
        return "Error: Could not get repository working directory";
    }

    std::string fullPath = std::string(repoPath) + filepath;
    FILE* file = fopen(fullPath.c_str(), "w");
    if (!file) {
        return "Error: Failed to open file for writing: " + fullPath;
    }
    fprintf(file, "%s", content.c_str());
    fclose(file);

    git_index* index = nullptr;
    int result = git_repository_index(&index, _repo);
    if (result != 0) {
        return "Error: Failed to get index: " + getLastError();
    }

    result = git_index_add_bypath(index, filepath.c_str());
    if (result != 0) {
        git_index_free(index);
        return "Error: Failed to add resolved file: " + getLastError();
    }

    result = git_index_write(index);
    git_index_free(index);

    if (result != 0) {
        return "Error: Failed to write index: " + getLastError();
    }

    return "OK";
}

std::string HybridLibgit2::completeMerge(const std::string& message, const std::string& authorName, const std::string& authorEmail) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_index* index = nullptr;
    int result = git_repository_index(&index, _repo);
    if (result != 0) {
        return "Error: Failed to get index: " + getLastError();
    }

    if (git_index_has_conflicts(index)) {
        git_index_free(index);
        return "Error: Unresolved conflicts remain";
    }

    git_oid tree_oid;
    result = git_index_write_tree(&tree_oid, index);
    git_index_free(index);

    if (result != 0) {
        return "Error: Failed to write tree: " + getLastError();
    }

    git_tree* tree = nullptr;
    result = git_tree_lookup(&tree, _repo, &tree_oid);
    if (result != 0) {
        return "Error: Failed to lookup tree: " + getLastError();
    }

    git_signature* sig = nullptr;
    result = git_signature_now(&sig, authorName.c_str(), authorEmail.c_str());
    if (result != 0) {
        git_tree_free(tree);
        return "Error: Failed to create signature: " + getLastError();
    }

    git_oid parent1_oid;
    result = git_reference_name_to_id(&parent1_oid, _repo, "HEAD");
    if (result != 0) {
        git_tree_free(tree);
        git_signature_free(sig);
        return "Error: Failed to get HEAD: " + getLastError();
    }

    git_commit* parent1 = nullptr;
    result = git_commit_lookup(&parent1, _repo, &parent1_oid);
    if (result != 0) {
        git_tree_free(tree);
        git_signature_free(sig);
        return "Error: Failed to lookup parent commit: " + getLastError();
    }

    git_oid parent2_oid;
    git_commit* parent2 = nullptr;

    git_reference* merge_head_ref = nullptr;
    if (git_reference_lookup(&merge_head_ref, _repo, "MERGE_HEAD") == 0) {
        const git_oid* oid = git_reference_target(merge_head_ref);
        if (oid) {
            git_oid_cpy(&parent2_oid, oid);
            git_commit_lookup(&parent2, _repo, &parent2_oid);
        }
        git_reference_free(merge_head_ref);
    }

    git_oid commit_oid;
    const git_commit* parents[2] = { parent1, parent2 };
    int parent_count = parent2 ? 2 : 1;

    result = git_commit_create(
        &commit_oid,
        _repo,
        "HEAD",
        sig,
        sig,
        nullptr,
        message.c_str(),
        tree,
        parent_count,
        parents
    );

    git_tree_free(tree);
    git_signature_free(sig);
    git_commit_free(parent1);
    if (parent2) git_commit_free(parent2);

    git_repository_state_cleanup(_repo);

    if (result != 0) {
        return "Error: Failed to create merge commit: " + getLastError();
    }

    char oid_str[41];
    git_oid_tostr(oid_str, sizeof(oid_str), &commit_oid);
    return oid_str;
}

std::string HybridLibgit2::listRemotes() {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_strarray remotes = {0};
    int result = git_remote_list(&remotes, _repo);
    if (result != 0) {
        return "Error: Failed to list remotes: " + getLastError();
    }

    std::ostringstream ss;
    ss << "[";
    for (size_t i = 0; i < remotes.count; i++) {
        if (i > 0) ss << ",";
        ss << "\"" << remotes.strings[i] << "\"";
    }
    ss << "]";
    git_strarray_free(&remotes);
    return ss.str();
}

std::string HybridLibgit2::addRemote(const std::string& name, const std::string& url) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_remote* remote = nullptr;
    int result = git_remote_create(&remote, _repo, name.c_str(), url.c_str());
    if (result != 0) {
        return "Error: Failed to add remote: " + getLastError();
    }
    git_remote_free(remote);
    return "OK";
}

std::string HybridLibgit2::getConfig(const std::string& path) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_config* config = nullptr;
    int result = git_repository_config(&config, _repo);
    if (result != 0) {
        return "Error: Failed to get config: " + getLastError();
    }

    const char* value = nullptr;
    result = git_config_get_string(&value, config, path.c_str());
    git_config_free(config);

    if (result != 0) {
        return "";
    }
    return value ? value : "";
}

// P2P server operations
std::string HybridLibgit2::listRefs() {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_reference_iterator* iter = nullptr;
    int result = git_reference_iterator_new(&iter, _repo);
    if (result != 0) {
        return "Error: Failed to create reference iterator: " + getLastError();
    }

    std::ostringstream ss;
    ss << "[";

    git_reference* ref = nullptr;
    bool first = true;
    while ((result = git_reference_next(&ref, iter)) == 0) {
        const git_oid* oid = git_reference_target(ref);
        const char* name = git_reference_name(ref);

        if (oid && name) {
            char oid_str[GIT_OID_HEXSZ + 1];
            git_oid_tostr(oid_str, sizeof(oid_str), oid);

            if (!first) ss << ",";
            first = false;
            ss << "{\"name\":\"" << name << "\",\"oid\":\"" << oid_str << "\"}";
        }
        git_reference_free(ref);
    }

    ss << "]";
    git_reference_iterator_free(iter);
    return ss.str();
}

std::string HybridLibgit2::packObjects(const std::vector<std::string>& wants, const std::vector<std::string>& haves) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_packbuilder* pb = nullptr;
    int result = git_packbuilder_new(&pb, _repo);
    if (result != 0) {
        return "Error: Failed to create packbuilder: " + getLastError();
    }

    // Create a revwalk to find all objects
    git_revwalk* walker = nullptr;
    if (git_revwalk_new(&walker, _repo) != 0) {
        git_packbuilder_free(pb);
        return "Error: Failed to create revwalk: " + getLastError();
    }

    // Process wants - insert commits to pack
    for (const auto& want_oid : wants) {
        git_oid oid;
        if (git_oid_fromstrn(&oid, want_oid.c_str(), want_oid.length()) == 0) {
            git_object* obj = nullptr;
            if (git_object_lookup(&obj, _repo, &oid, GIT_OBJECT_COMMIT) == 0) {
                // Walk from this commit
                git_revwalk_push(walker, &oid);
                git_object_free(obj);
            }
        }
    }

    // Process haves - mark as uninteresting
    for (const auto& have_oid : haves) {
        git_oid oid;
        if (git_oid_fromstrn(&oid, have_oid.c_str(), have_oid.length()) == 0) {
            git_revwalk_hide(walker, &oid);
        }
    }

    // Walk commits and insert into packbuilder
    git_oid oid;
    while (git_revwalk_next(&oid, walker) == 0) {
        git_commit* commit = nullptr;
        if (git_commit_lookup(&commit, _repo, &oid) == 0) {
            git_packbuilder_insert_commit(pb, &oid);
            
            // Also insert tree
            git_tree* tree = nullptr;
            if (git_commit_tree(&tree, commit) == 0) {
                const git_oid* tree_oid = git_tree_id(tree);
                git_packbuilder_insert_tree(pb, tree_oid);
                git_tree_free(tree);
            }
            git_commit_free(commit);
        }
    }

    git_revwalk_free(walker);

    // Write pack to buffer
    git_buf buf = {0};
    result = git_packbuilder_write_buf(&buf, pb);
    git_packbuilder_free(pb);

    if (result != 0) {
        return "Error: Failed to write packfile: " + getLastError();
    }

    // Encode to base64
    std::vector<uint8_t> data((uint8_t*)buf.ptr, (uint8_t*)buf.ptr + buf.size);
    std::string base64 = base64_encode(data);
    git_buf_dispose(&buf);

    return base64;
}

std::string HybridLibgit2::indexPack(const std::string& packDataBase64) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    // Decode base64
    std::vector<uint8_t> data = base64_decode(packDataBase64);
    if (data.empty()) {
        return "Error: Failed to decode base64 data";
    }

    git_indexer* indexer = nullptr;
    git_transfer_progress stats = {0};

    // Create indexer with repo's odb path
    git_buf path = {0};
    git_repository_item_path(&path, _repo, GIT_REPOSITORY_ITEM_OBJECTS);
    
    int result = git_indexer_new(&indexer, path.ptr, 0, nullptr, nullptr);
    git_buf_dispose(&path);
    
    if (result != 0) {
        return "Error: Failed to create indexer: " + getLastError();
    }

    // Append data
    result = git_indexer_append(indexer, data.data(), data.size(), &stats);
    if (result != 0) {
        git_indexer_free(indexer);
        return "Error: Failed to append pack data: " + getLastError();
    }

    // Commit the packfile
    result = git_indexer_commit(indexer, &stats);
    if (result != 0) {
        git_indexer_free(indexer);
        return "Error: Failed to commit packfile: " + getLastError();
    }

    // Get the packfile hash
    const git_oid* pack_oid = git_indexer_hash(indexer);
    char oid_str[GIT_OID_HEXSZ + 1];
    git_oid_tostr(oid_str, sizeof(oid_str), pack_oid);
    git_indexer_free(indexer);

    return oid_str;
}

std::string HybridLibgit2::updateRef(const std::string& ref, const std::string& oid) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_oid target_oid;
    if (git_oid_fromstrn(&target_oid, oid.c_str(), oid.length()) != 0) {
        return "Error: Invalid OID format";
    }

    git_reference* new_ref = nullptr;
    int result = git_reference_create(&new_ref, _repo, ref.c_str(), &target_oid, 1, nullptr);
    if (result != 0) {
        return "Error: Failed to update ref: " + getLastError();
    }

    if (new_ref) {
        git_reference_free(new_ref);
    }

    return ref;
}

std::string HybridLibgit2::readObject(const std::string& oid) {
    if (!ensureRepoOpen()) {
        return "Error: No repository open";
    }

    git_oid target_oid;
    if (git_oid_fromstrn(&target_oid, oid.c_str(), oid.length()) != 0) {
        return "Error: Invalid OID format";
    }

    git_object* obj = nullptr;
    int result = git_object_lookup(&obj, _repo, &target_oid, GIT_OBJECT_ANY);
    if (result != 0) {
        return "Error: Failed to lookup object: " + getLastError();
    }

    git_otype type = git_object_type(obj);
    std::string json_result;

    if (type == GIT_OBJECT_BLOB) {
        git_blob* blob = (git_blob*)obj;
        const void* content = git_blob_rawcontent(blob);
        size_t size = git_blob_rawsize(blob);

        std::vector<uint8_t> data((uint8_t*)content, (uint8_t*)content + size);
        std::string base64 = base64_encode(data);

        std::ostringstream ss;
        ss << "{\"type\":\"blob\",\"size\":" << size << ",\"content\":\"" << base64 << "\"}";
        json_result = ss.str();
    } else if (type == GIT_OBJECT_COMMIT) {
        git_commit* commit = (git_commit*)obj;
        const char* message = git_commit_message(commit);
        const git_signature* author = git_commit_author(commit);
        const git_oid* tree_id = git_commit_tree_id(commit);

        char tree_oid_str[GIT_OID_HEXSZ + 1];
        git_oid_tostr(tree_oid_str, sizeof(tree_oid_str), tree_id);

        std::ostringstream ss;
        ss << "{\"type\":\"commit\",\"tree\":\"" << tree_oid_str << "\"";
        if (author) {
            ss << ",\"author\":{\"name\":\"" << (author->name ? author->name : "") << "\",\"email\":\"" << (author->email ? author->email : "") << "\",\"timestamp\":" << author->when.time << "}";
        }
        if (message) {
            ss << ",\"message\":\"" << message << "\"";
        }
        ss << "}";
        json_result = ss.str();
    } else if (type == GIT_OBJECT_TREE) {
        json_result = "{\"type\":\"tree\",\"entries\":[]}";
    } else {
        json_result = "{\"type\":\"unknown\"}";
    }

    git_object_free(obj);
    return json_result;
}

} // namespace margelo::nitro::libgit2
