#include <bits/stdc++.h>
using namespace std;

pair<long long, long long> divisorInfo(long long n) {
    long long cnt = 0, sum = 0;
    for (long long i = 1; i * i <= n; ++i) {
        if (n % i == 0) {
            ++cnt;
            sum += i;
            if (i != n / i) {
                ++cnt;
                sum += n / i;
            }
        }
    }
    return make_pair(cnt, sum);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n;
    cin >> n;
    pair<long long, long long> res = divisorInfo(n);
    cout << res.first << ' ' << res.second << '\n';
    return 0;
}
