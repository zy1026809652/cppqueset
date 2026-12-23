#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<char> comp(n + 1, 0);
    long long sum = 0;
    for (int i = 2; i <= n; ++i) {
        if (comp[i]) continue;
        sum += i;
        if ((long long)i * i <= n) {
            for (long long j = (long long)i * i; j <= n; j += i)
                comp[(int)j] = 1;
        }
    }
    cout << sum << '\n';
    return 0;
}
