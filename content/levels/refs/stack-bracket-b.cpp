#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s;
    cin >> s;
    stack<char> st;
    int maxDepth = 0;
    for (size_t i = 0; i < s.size(); ++i) {
        char c = s[i];
        if (c == '(' || c == '[' || c == '{') {
            st.push(c);
            if ((int)st.size() > maxDepth) maxDepth = (int)st.size();
        } else {
            if (st.empty()) {
                cout << -1 << '\n';
                return 0;
            }
            char t = st.top();
            st.pop();
            if ((c == ')' && t != '(') || (c == ']' && t != '[') || (c == '}' && t != '{')) {
                cout << -1 << '\n';
                return 0;
            }
        }
    }
    if (!st.empty()) {
        cout << -1 << '\n';
        return 0;
    }
    cout << maxDepth << '\n';
    return 0;
}
