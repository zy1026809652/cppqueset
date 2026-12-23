#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string a, b;
    cin >> a >> b;
    if (a == "0" || b == "0") {
        cout << "0\n";
        return 0;
    }
    int n = (int)a.size(), m = (int)b.size();
    vector<int> prod(n + m, 0);
    for (int i = n - 1; i >= 0; --i) {
        for (int j = m - 1; j >= 0; --j) {
            prod[i + j + 1] += (a[i] - '0') * (b[j] - '0');
        }
    }
    for (int k = n + m - 1; k > 0; --k) {
        prod[k - 1] += prod[k] / 10;
        prod[k] %= 10;
    }
    int start = 0;
    while (start < n + m - 1 && prod[start] == 0) ++start;
    for (int k = start; k < n + m; ++k) cout << prod[k];
    cout << '\n';
    return 0;
}
